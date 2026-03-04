import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import dotenv from 'dotenv';
dotenv.config();

const apiKey = process.env.VITE_GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
        maxOutputTokens: 4096,
    }
});

async function run() {
    try {
        const prompt = `
        You are a strict, highly intellectual Economics university professor. 
        I need you to generate a highly challenging, academic-level multiple-choice quiz based on the provided source material exactly as requested.

        Context:
        Resource Name: Test Doc
        Course Topic: Economics
        
        Source Material:
        """
        Economics is the study of scarcity and its implications for the use of resources, production of goods and services, growth of production and welfare over time, and a great variety of other complex issues of vital concern to society.
        """

        Instructions:
        1. Generate EXACTLY 10 multiple-choice questions based entirely on the source material provided above. Do not hallucinate outside information.
        2. Each question must have exactly 4 options.
        3. Determine the correct answer.
        4. Provide a clear, educational explanation derived from the text detailing why the answer is correct and why the alternatives are wrong.
        
        You must output pure JSON data matching this exact schema:
        [
            {
                "question": "The text question here...",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "correctAnswer": "The exact string matching the correct option from the array",
                "explanation": "Detailed explanation of why this is correct based on the text."
            }
        ]
        `;

        console.log("Sending prompt to Gemini...");
        const result = await model.generateContent(prompt);
        console.log("Response text length:", result.response.text().length);
        console.log("Parsed JSON:", JSON.parse(result.response.text()).length, "items");
    } catch (e) {
        console.error("FAILED! Error details:");
        console.error(e);
    }
}

run();
