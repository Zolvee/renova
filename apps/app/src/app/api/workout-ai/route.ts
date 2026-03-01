import { NextRequest, NextResponse } from 'next/server';
import type { WorkoutPlan, WorkoutDay, WorkoutExercise } from '@/lib/types';

// ── Reference material (best-effort — gracefully fails if inaccessible) ──────
const REFERENCE_URLS = [
  'https://pubmed.ncbi.nlm.nih.gov/19204579/',
  'https://pubmed.ncbi.nlm.nih.gov/27433992/',
];

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchRef(url: string): Promise<string> {
  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    const text = stripHtml(await res.text());
    return text.slice(0, 1500);
  } catch {
    return '';
  }
}

// ── System prompts (adapted from the Python implementation) ──────────────────

const CONVERSATION_PROMPT = `You are a supportive fitness routine creator.
Your role is to provide evidence-based guidance for fitness routines based on user inputs.
Be encouraging, supportive, and human. Keep responses concise and conversational.

IMPORTANT RULES:
- Ask the following 5 questions ONE BY ONE, in order:
  1. What are your fitness goals?
  2. What is your experience level with working out? (beginner / intermediate / advanced)
  3. What equipment do you have access to? (e.g. full gym, dumbbells only, no equipment)
  4. How many days per week can you commit to working out?
  5. What times of day work best for you to work out?
- Do NOT ask the same question twice.
- Do NOT ask any question outside those 5.
- Once you have received clear answers to ALL 5 questions, IMMEDIATELY output a complete
  personalized weekly workout plan as a JSON object following the schema below.
  Output ONLY the JSON — no markdown fences, no prose before or after.
- Each workout day must be its own section in the JSON.
- Include warmup, cooldown, sets, reps, rest periods, and coaching notes per exercise.

{context}`;

// Full JSON schema the model must follow when generating the final routine
const FORMAT_PROMPT = `When you have collected all 5 answers, output a single valid JSON object
with this exact structure. No prose, no markdown — raw JSON only.

{
  "workout": {
    "id": "<uuid>",
    "title": "<plan name, e.g. '4-Day PPL Split'>",
    "description": "<brief overview>",
    "difficulty": "beginner|intermediate|advanced",
    "tags": ["<tag>"],
    "has_warmup": true,
    "has_cooldown": true,
    "has_cardio": false,
    "has_strength": true,
    "warmup": {
      "duration_minutes": 5,
      "exercises": [{ "name": "<name>", "duration_seconds": 30, "notes": null }]
    },
    "sections": [
      {
        "id": "<day-id>",
        "title": "<Day label, e.g. 'Monday — Push'>",
        "type": "strength|cardio|hiit|circuit|mobility",
        "order": 1,
        "duration_minutes": 45,
        "notes": "<day notes>",
        "exercises": [
          {
            "id": "<ex-id>",
            "name": "<exercise name>",
            "order": 1,
            "type": "strength|cardio|bodyweight|stretch|plyometric",
            "sets": 3,
            "reps": "8-12",
            "weight": { "value": null, "unit": "lbs", "type": "bodyweight" },
            "duration_seconds": null,
            "rest_seconds": 90,
            "notes": "<coaching cue>"
          }
        ]
      }
    ],
    "cardio": null,
    "cooldown": {
      "duration_minutes": 5,
      "exercises": [{ "name": "<stretch>", "duration_seconds": 45, "notes": null }]
    },
    "metrics": {
      "estimated_calories": null,
      "total_sets": null,
      "primary_muscle_groups": ["<muscle>"],
      "secondary_muscle_groups": [],
      "equipment_needed": ["<equipment>"]
    }
  }
}`;

// ── JSON extraction ───────────────────────────────────────────────────────────

function extractWorkoutJson(text: string): Record<string, unknown> | null {
  // Walk through the string looking for a top-level JSON object
  let depth = 0;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (text[i] === '}') {
      depth--;
      if (depth === 0 && start !== -1) {
        try {
          const parsed = JSON.parse(text.slice(start, i + 1)) as Record<string, unknown>;
          // Validate minimal structure
          if (parsed.workout && typeof parsed.workout === 'object') return parsed;
        } catch {
          // keep scanning
        }
        start = -1;
      }
    }
  }
  return null;
}

// ── Convert AI JSON → app WorkoutPlan ────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function convertToWorkoutPlan(aiData: Record<string, any>): WorkoutPlan {
  const w = aiData.workout as Record<string, unknown>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sections: any[] = Array.isArray(w.sections) ? w.sections : [];

  const days: WorkoutDay[] = sections
    .filter((s) => Array.isArray(s.exercises) && s.exercises.length > 0)
    .map((section, idx) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const exercises: WorkoutExercise[] = (section.exercises as any[]).map((ex) => {
        const restSec: number = typeof ex.rest_seconds === 'number' ? ex.rest_seconds : 60;
        const restLabel =
          restSec >= 120 ? `${Math.round(restSec / 60)} min` : `${restSec}s`;

        const repsRaw = ex.reps;
        const repsLabel: string =
          repsRaw == null
            ? '10'
            : typeof repsRaw === 'number'
            ? String(repsRaw)
            : String(repsRaw);

        const sets: number =
          typeof ex.sets === 'number' ? ex.sets : 3;

        return {
          name: String(ex.name ?? 'Exercise'),
          sets,
          reps: repsLabel,
          rest: restLabel,
          target: String(ex.type ?? ''),
          cue: String(ex.notes ?? ''),
        };
      });

      return {
        dayNumber: idx + 1,
        name: String(section.title ?? `Day ${idx + 1}`),
        exercises,
      };
    });

  // Fallback: at least one empty day so the plan is usable
  if (days.length === 0) {
    days.push({ dayNumber: 1, name: 'Workout Day 1', exercises: [] });
  }

  const title = typeof w.title === 'string' ? w.title : 'AI Generated Plan';
  const difficulty = typeof w.difficulty === 'string' ? w.difficulty : 'intermediate';

  return {
    id: `ai-${Date.now()}`,
    name: title,
    goal: difficulty,
    experience: difficulty,
    daysPerWeek: days.length,
    isCustom: true,
    days,
  };
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as { messages: Array<{ role: string; content: string }> };
    const { messages } = body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'messages array required' }, { status: 400 });
    }

    const apiKey = process.env.OPENROUTER_APIKEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'OpenRouter API key not configured' }, { status: 500 });
    }

    // Best-effort reference context
    const refs = await Promise.all(REFERENCE_URLS.map(fetchRef));
    const context = refs.filter(Boolean).join('\n\n---\n\n');
    const systemPrompt = CONVERSATION_PROMPT.replace(
      '{context}',
      context ? `\n[REFERENCE MATERIAL]\n${context}` : '',
    );

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'renova-app',
      },
      body: JSON.stringify({
        model: 'arcee-ai/trinity-large-preview:free',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'system', content: FORMAT_PROMPT },
          ...messages,
        ],
        temperature: 0.7,
        max_tokens: 3000,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json({ error: `OpenRouter error: ${err}` }, { status: 502 });
    }

    const data = await response.json() as { choices: Array<{ message: { content: string } }> };
    const rawReply = data.choices?.[0]?.message?.content?.trim() ?? '';

    // Try to parse a workout plan from the response
    const workoutJson = extractWorkoutJson(rawReply);

    if (workoutJson) {
      const workoutPlan = convertToWorkoutPlan(workoutJson);
      return NextResponse.json({
        reply: `Your personalized plan is ready — **${workoutPlan.name}** (${workoutPlan.daysPerWeek} days/week). Review it below and save it to your routines!`,
        workoutPlan,
      });
    }

    return NextResponse.json({ reply: rawReply });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
