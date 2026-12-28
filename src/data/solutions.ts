export interface Solution {
  title: string;
  body: string;
}

export const solutions: readonly Solution[] = [
  {
    title: "RAG: Real-Backed Answers",
    body: "Enhance the accuracy of your AI with responses based on your own data. RAG (Retrieval-Augmented Generation) combines the power of natural language with real-time retrieval of relevant information. Perfect for virtual assistants, help centers, and internal systems that need to speak with facts.",
  },
  {
    title: "Intelligent Agents: Automation That Thinks",
    body: "More than a chatbot: a digital collaborator. Our intelligent agents can understand, decide, and execute complex tasks on their own, integrating with your systems and workflows. Operational efficiency and 24/7 service without losing the human touch.",
  },
  {
    title: "MCP: Connect Your AI to Your Systems in Seconds",
    body: "Let your AI assistant interact with your tools, files, and APIs—without complex integrations. MCP (Model Context Protocol) enables secure and flexible connections so your AI can act with real knowledge and context. Access what you need, when you need it.",
  },
  {
    title: "LangGraph: Smart and Adaptable Workflows",
    body: "Build conversational experiences that adjust in real time. LangGraph allows you to design dynamic flows where your AI can loop steps, make decisions, or adapt to changing scenarios. Ideal for complex processes, tech support, or customized solutions.",
  },
  {
    title: "CAG: Human-Sounding Conversational Responses",
    body: "Make your AI not just understand—but talk like a person. With CAG, your virtual assistants respond naturally, with empathy and fluency—all based on the context they already have.",
  },
];
