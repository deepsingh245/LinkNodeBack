import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config();

const envSchema = z.object({
    PORT: z.string().default('3000'),
    DATABASE_URL: z.string().describe('PostgreSQL Connection URL'),
    DIRECT_URL: z.string().optional().describe('Direct Connection URL for migrations'),
    SUPABASE_URL: z.string().optional(),
    SUPABASE_SERVICE_KEY: z.string().optional(),
    REDIS_URL: z.string().optional().default('redis://localhost:6379'),
    OPENAI_API_KEY: z.string().optional(),
    LINKEDIN_CLIENT_ID: z.string().optional(),
    LINKEDIN_CLIENT_SECRET: z.string().optional(),
});

export const env = envSchema.parse(process.env);
