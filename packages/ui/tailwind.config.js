/** @type {import('tailwindcss').Config} */
const config = {
    content: ['./**/*.{ts,tsx,js,jsx,mdx}'],
    theme: {
        extend: {
            background:
                'oklch(var(--background) / <alpha-value>)',
            foreground:
                'oklch(var(--foreground) / <alpha-value>)',
            primary:
                'oklch(var(--primary) / <alpha-value>)',
            'primary-foreground':
                'oklch(var(--primary-foreground) / <alpha-value>)',
            secondary:
                'oklch(var(--secondary) / <alpha-value>)',
            'secondary-foreground':
                'oklch(var(--secondary-foreground) / <alpha-value>)',
            muted:
                'oklch(var(--muted) / <alpha-value>)',
            'muted-foreground':
                'oklch(var(--muted-foreground) / <alpha-value>)',
            accent:
                'oklch(var(--accent) / <alpha-value>)',
            'accent-foreground':
                'oklch(var(--accent-foreground) / <alpha-value>)',
            destructive:
                'oklch(var(--destructive) / <alpha-value>)',
            border:
                'oklch(var(--border) / <alpha-value>)',
            input:
                'oklch(var(--input) / <alpha-value>)',
            ring: 'oklch(var(--ring) / <alpha-value>)',
            card: 'oklch(var(--card) / <alpha-value>)',
            'card-foreground':
                'oklch(var(--card-foreground) / <alpha-value>)',
        },

        borderRadius: {
            sm: 'var(--radius-sm)',
            md: 'var(--radius-md)',
            lg: 'var(--radius-lg)',
            xl: 'var(--radius-xl)',
        },
    },
    plugins: [],
};

export default config;
