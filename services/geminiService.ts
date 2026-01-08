
import { GoogleGenAI } from "@google/genai";
import { Villager, Bug } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export async function getVillagerResponse(
  villager: Villager, 
  playerInventory: Bug[], 
  userMessage?: string
): Promise<string> {
  const model = 'gemini-3-flash-preview';
  
  const inventoryStr = playerInventory.length > 0 
    ? `玩家正带着: ${playerInventory.map(b => b.species).join(', ')}。` 
    : "玩家的背包是空的。";

  const prompt = userMessage 
    ? `你正在像素昆虫捕捉游戏中扮演角色 ${villager.name}。 
       性格设定: ${villager.personality}。
       当前环境: ${inventoryStr}。
       玩家说: "${userMessage}"。
       请以角色的口吻简短回答（最多2句话），必须使用中文。`
    : `你正在像素游戏中扮演 ${villager.name}。 
       性格设定: ${villager.personality}。
       玩家刚刚走到了你面前。${inventoryStr}。
       请以符合性格的口吻给出一个简短的欢迎语（最多20个字），必须使用中文。`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.8,
        topP: 0.9,
      }
    });

    return response.text || "你好啊，邻居！";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "今天的风儿吹得真惬意，不是吗？";
  }
}
