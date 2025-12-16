import { GoogleGenAI } from "@google/genai";
import { env } from '../config/env';

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_INSTRUCTION = `
You are a world-class LinkedIn ghostwriter and social media strategist. 
Your goal is to write high-engagement LinkedIn posts based on user topics.

Follow these formatting rules strictly:
1. Use short paragraphs (1-2 sentences max).
2. Use a "Hook" in the first line to grab attention.
3. Use bullet points or emojis where appropriate for readability.
4. End with a "Call to Action" (CTA) question to drive comments.
5. Do not include hashtags unless specifically asked.
6. Keep the tone consistent with the requested style.

Tone Guidelines:
- Professional: Informative, polished, corporate but not boring.
- Casual: Friendly, relatable, conversational, uses 'I' and 'You'.
- Viral: Punchy, short sentences, slight clickbait, high energy, strong hook.
- Thought Leader: Visionary, insightful, authoritative, "Here is what I learned".
- Controversial: Challenges status quo, bold, definitive statements.
`;


export const generateImageForPost = async (topic: string): Promise<string> => {
    try {
        const model = "gemini-2.5-flash-image";

        const response = await ai.models.generateContent({
            model: model,
            contents: {
                parts: [
                    { text: `Create a professional, high-quality illustration suitable for a LinkedIn post about: ${topic}. minimalist, business style.` },
                ],
            },
            config: {
                imageConfig: {
                    aspectRatio: "1:1"
                }
            }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData && part.inlineData.data) {
                const base64EncodeString: string = part.inlineData.data;
                return `data:image/png;base64,${base64EncodeString}`;
            }
        }

        throw new Error("No image generated.");
    } catch (error) {
        console.error("Gemini Image Generation Error:", error);
        throw error;
    }
};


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
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Write a LinkedIn post about: "${topic}".`,
            config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                temperature: 0.7,
                maxOutputTokens: 1000,
            },
        });

        return response.text || 'Failed to generate content.';
    } catch (error) {
        console.error('Google Gemini Error:', error);
        throw new Error('Failed to generate post content');
    }
};
