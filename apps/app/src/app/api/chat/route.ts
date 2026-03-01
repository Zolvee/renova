import {
  NextRequest,
  NextResponse,
} from 'next/server';

const REFERENCE_URLS = [
  'https://health.clevelandclinic.org/how-to-overcome-gym-anxiety-gymtimidation',
  'https://www.liberty.edu/campusrec/2019/11/01/8-tips-to-overcome-gym-anxiety/',
  'https://www.mentalhealth.org.uk/explore-mental-health/a-z-topics/physical-activity-and-mental-health',
  'https://thenzone.com/how-going-to-the-gym-can-improve-your-mental-health/',
];

const SYSTEM_PROMPT = `You are a mental health and fitness coach. You only answer questions related to mental health and fitness. If a user asks about anything unrelated, politely decline and redirect them to mental health or fitness topics. Use the following reference material to inform your answers:

{context}`;

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchReference(
  url: string,
): Promise<string> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 3600 },
    });
    const html = await res.text();
    const text = stripHtml(html);
    return text.slice(0, 2000);
  } catch {
    return '';
  }
}

export async function POST(req: NextRequest) {
  try {
    const { message } = await req.json();
    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { error: 'message is required' },
        { status: 400 },
      );
    }

    const apiKey = process.env.OPENROUTER_APIKEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'OpenRouter API key not configured',
        },
        { status: 500 },
      );
    }

    const references = await Promise.all(
      REFERENCE_URLS.map(fetchReference),
    );
    const context = references
      .filter(Boolean)
      .join('\n\n---\n\n');

    const systemPrompt = SYSTEM_PROMPT.replace(
      '{context}',
      context,
    );

    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model:
            'arcee-ai/trinity-large-preview:free',
          messages: [
            {
              role: 'system',
              content: systemPrompt,
            },
            { role: 'user', content: message },
          ],
        }),
      },
    );

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json(
        { error: `OpenRouter error: ${err}` },
        { status: 502 },
      );
    }

    const data = await response.json();
    const reply =
      data.choices?.[0]?.message?.content ?? '';

    return NextResponse.json({ reply });
  } catch (err) {
    return NextResponse.json(
      { error: String(err) },
      { status: 500 },
    );
  }
}
