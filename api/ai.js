import OpenAI from "openai";

const openai = new OpenAI({
    apiKey: process.env.NVIDIA_KEY,
    baseURL: "https://integrate.api.nvidia.com/v1"
});

export default async function handler(req, res) {

    if (req.method !== "POST") {
        return res.status(405).json({ error: "POST only" });
    }

    const { prompt } = req.body;

    if (!prompt) {
        return res.status(400).json({ error: "no prompt" });
    }

    try {

        const completion =
            await openai.chat.completions.create({
                model: "deepseek-ai/deepseek-v4-pro",
                messages: [
                    {
                        role: "system",
                        content: `
你是Minecraft模组推荐AI。
必须输出JSON，不要任何解释。
                        `
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.7,
                top_p: 0.95,
                max_tokens: 2000,
                stream: false
            });

        const text =
            completion.choices[0]?.message?.content || "{}";

        let json;

        try {
            json = JSON.parse(text);
        } catch (e) {
            json = {
                type: "error",
                raw: text
            };
        }

        res.status(200).json(json);

    } catch (err) {

        res.status(500).json({
            error: "AI request failed",
            detail: err.message
        });

    }
}
