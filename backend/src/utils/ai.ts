import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-1.5-flash" });

export interface LeadAnalysis {
  score: number;
  reason: string;
  suggested_time?: string;
}

export async function analyzeLead(leadContext: any): Promise<LeadAnalysis> {
  const prompt = `
    Analyze this chess academy lead and provide a "Lead Hotness Score" (0-100) and a brief reason.
    Also suggest the best time to call them based on the context.

    LEAD DATA:
    - Name: ${leadContext.name}
    - Source: ${leadContext.source}
    - Status: ${leadContext.status}
    - Notes: ${leadContext.notes || "No notes provided"}
    - Trial Attended: ${leadContext.trial_attended ? "Yes" : "No"}
    - Created At: ${leadContext.created_at}

    Provide the response in JSON format:
    {
      "score": number,
      "reason": "string (max 15 words)",
      "suggested_time": "string (e.g. 'Morning', 'Evening')"
    }
  `;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("[AI Lead Analysis Error]", error);
    return { score: 50, reason: "Unable to analyze at this time.", suggested_time: "Unknown" };
  }
}

export async function generateParentReport(studentContext: any): Promise<string> {
  const prompt = `
    You are a professional Chess Coach at "AcademyFlow". 
    Write a 3-paragraph encouraging progress report for a parent about their child: ${studentContext.name}.
    Use the provided technical data to make it specific but keep it "human-friendly" and warm.

    DATA:
    - Curriculum Progress: ${studentContext.completedModules} modules completed recently.
    - Lichess Rating Trend: ${studentContext.ratingTrend}
    - Attendance: ${studentContext.attendanceRate}% in the last 30 days.
    - Recent Achievement: ${studentContext.achievement || "Consistently practicing"}

    FORMAT:
    - Paragraph 1: Opening and general praise.
    - Paragraph 2: Specific chess growth based on data.
    - Paragraph 3: Looking forward and encouragement.
    
    Keep it under 200 words.
  `;

  try {
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error("[AI Parent Report Error]", error);
    return "We are seeing consistent progress in the latest sessions. Focus remains on tactical awareness and endgame basics.";
  }
}
