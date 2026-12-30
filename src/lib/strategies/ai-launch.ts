// An ordinary ChatGPT link with a public, non-sensitive starter prompt.
// No tool call, auth token or private report data is passed through the URL.
export const strategyStarterPrompt = "I want to backtest a trading strategy using KanzQuant. Ask me for my strategy idea, then use KanzQuant's available MCP tools to check supported rules, run the backtest after I confirm, and show the verified results and leaderboard status. If KanzQuant is not connected or unavailable, direct me to https://kanz-quant.vercel.app/strategies/settings to connect it. Do not invent results.";
export const strategyChatUrl = "https://chatgpt.com/?q=" + encodeURIComponent(strategyStarterPrompt);

export const claudeConnectorUrl = "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=KanzQuant&connectorUrl=" + encodeURIComponent("https://kanz-quant.vercel.app/mcp");
