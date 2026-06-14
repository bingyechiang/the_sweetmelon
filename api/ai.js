export default async function handler(req, res) {

    if (req.method !== "POST") {
        return res.status(405).json({ error: "POST only" });
    }

    const { prompt } = req.body;

    if (!prompt) {
        return res.status(400).json({ error: "no prompt" });
    }

    const systemPrompt = `
你是Minecraft模组推荐AI。

你的任务：
1. 理解用户需求
2. 推荐模组或整合包（优先Modrinth生态）
3. 输出必须是严格JSON，不要任何解释文字

输出格式：

{
  "type": "mod_search | modpack | hybrid",
  "intent": "",
  "results": [
    {
      "title": "",
      "description": "",
      "reason": "",
      "modrinth_id": "",
      "download_url": "",
      "tags": ["", ""]
    }
  ]
}

规则：
- 只输出JSON
- 不要markdown
- 不要解释
- 不要多余文字
`;

    const response = await fetch(
        "https://integrate.api.nvidia.com/v1/chat/completions",
        {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${process.env.NVIDIA_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "deepseek-v4-pro",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: prompt }
                ],
                temperature: 0.6,
                max_tokens: 2000
            })
        }
    );

    const data = await response.json();

    let text = data?.choices?.[0]?.message?.content || "{}";

    let json;

    try {
        json = JSON.parse(text);
    } catch (e) {
        json = {
            type: "error",
            results: []
        };
    }

    res.status(200).json(json);
}
