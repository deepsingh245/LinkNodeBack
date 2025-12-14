import OpenAI from 'openai';
import { env } from '../config/env';

const openai = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
});

export const generatePostContent = async (topic: string, style: 'PROFESSIONAL' | 'CASUAL' | 'VIRAL', context?: string): Promise<string> => {
    let systemPrompt = 'You are a LinkedIn content expert.';

    switch (style) {
        case 'PROFESSIONAL':
            systemPrompt += ' Write in a professional, thought-provoking tone suitable for industry leaders.';
            break;
        case 'CASUAL':
            systemPrompt += ' Write in a friendly, approachable, and personal tone.';
            break;
        case 'VIRAL':
            systemPrompt += ' Write in a punchy, engaging style with hooks and emojis designed for high engagement.';
            break;
    }

    if (context) {
        systemPrompt += ` Context: ${context}`;
    }

    try {
        const response = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: `Write a LinkedIn post about: ${topic}` },
            ],
            temperature: 0.7,
            max_tokens: 500,
        });

        return response.choices[0].message.content || 'Failed to generate content.';
    } catch (error) {
        console.error('OpenAI Error:', error);
        throw new Error('Failed to generate post content');
    }
};
