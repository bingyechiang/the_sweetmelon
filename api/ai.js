import OpenAI from "openai";

const client = new OpenAI({
    apiKey: process.env.NVIDIA_API_KEY,
    baseURL: "https://integrate.api.nvidia.com/v1",
});

export default async function handler(req, res) {

    if (req.method !== "POST") {
        return res.status(405).json({ error: "POST only" });
    }

    try {

        const { query, context } = req.body;

        const completion = await client.chat.completions.create({
            model: "deepseek-ai/deepseek-v4-pro",

            messages: [
                {
                    role: "system",
                    content:
                        "你是Minecraft整合包推荐AI，只输出JSON，不要解释。"
                },
                {
                    role: "user",
                    content: `
用户需求：${query}

候选模组数据：
${JSON.stringify(context?.slice(0, 5) || [])}

请输出格式：
{
  "recommend": [
    {
      "name": "整合包名称",
      "reason": "一句话原因"
    }
  ]
}
`
                }
            ],

            temperature: 0.7,
            top_p: 0.95,
            max_tokens: 800
        });

        const text =
            completion.choices[0]?.message?.content || "{}";

        let json;

        try {
            json = JSON.parse(text);
        } catch (e) {
            json = { recommend: [] };
        }

        res.status(200).json(json);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            recommend: []
        });

    }
}
