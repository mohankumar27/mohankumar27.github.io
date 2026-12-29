---
title: "LangChain4j 101: The Model Context Protocol (MCP): The “USB Port” for AI Agents"
description: "Connect a LangChain4j agent to tools exposed through the Model Context Protocol."
pubDate: "2026-01-27"
mediumUrl: "https://medium.com/@mohankumarsagadevan/langchain4j-101-the-model-context-protocol-mcp-the-usb-port-for-ai-agents-a1aa7e8a197f"
tags: ["Java","AI agents","MCP"]
series: "langchain4j-101"
seriesOrder: 5
---

In our previous post, **“**[**Giving Your AI Hands**](../langchain4j-function-calling/)**,”** we taught our agent to execute Java methods using the `@Tool` annotation. This is powerful for connecting to your specific internal business logic.

But what if you want your agent to interact with **GitHub**, **Google Drive**, **Slack**, or your **local file system**? Writing custom `@Tool` wrappers for every third-party API is exhausting and creates maintenance nightmares.

Enter the **Model Context Protocol (MCP)**.

In this post, we will explore how LangChain4j supports [MCP](https://github.com/langchain4j/langchain4j/blob/main/docs/docs/tutorials/mcp.md) to instantly plug your agent into a massive ecosystem of pre-built tools using a standardized protocol.

## The MCP Architecture: Client, Server, and Host

Before writing code, it is helpful to understand the architecture, which decouples the AI model from the tools it uses:

-   **MCP Server:** A standalone process (running locally or remotely) that exposes specific tools, resources, or prompts. For example, the [**Tavily Search MCP Server**](https://github.com/tavily-ai/tavily-mcp) exposes web search capabilities.
-   **MCP Client:** Your LangChain4j application. It connects to the server and discovers available tools.
-   **Transport:** How they talk. This is usually **STDIO** (standard input/output for local processes) or **SSE** (Server-Sent Events for HTTP).

LangChain4j acts as an **MCP Client**, allowing your Java application to consume any standard MCP Server.

## Step 1: Adding necessary dependencies

`Maven(pom.xml)`

```xml
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-mcp</artifactId>
</dependency>
```

`Gradle(build.gradle)`

```groovy
implementation "dev.langchain4j:langchain4j-mcp"
```

## Step 2: Configuring the MCP Client in LangChain4j

In LangChain4j, connecting to an MCP server is straightforward. We configure a `McpClient` that communicates over `stdio` (standard input/output), which is common for local Docker-based servers.

`McpConfig.java`

```java
@Configuration
public class McpConfig {

    @Value("${tavily.api.key}")
    private String tavilyApiKey;

    // 1. Define the Client as a Bean (so Spring can close it automatically)
    @Bean(destroyMethod = "close")
    public McpClient tavilyMcpClient() {
        McpTransport transport = new StdioMcpTransport.Builder()
                .command(List.of("npx", "-y", "tavily-mcp"))
                .environment(Map.of("TAVILY_API_KEY", tavilyApiKey))
                .logEvents(true)
                .build();

        return new DefaultMcpClient.Builder()
                .transport(transport)
                .toolExecutionTimeout(Duration.ofSeconds(60))
                .build();
    }

    // 2. Define the ToolProvider
    @Bean
    public ToolProvider tavilyToolProvider(McpClient mcpClient) {
        return McpToolProvider.builder()
                .mcpClients(List.of(mcpClient))
                .build();
    }
}
```

## Step 3: Wiring MCP into `AiService`

Now that we have a client, we need to expose it to our AI agent. LangChain4j allows us to register the `McpClient` as a **Tool Provider** when building an AI Service.

`SearchAssistant.java`

```java
public interface SearchAssistant {
    @SystemMessage("You are a Search assistant having access to search the internet. Use appropriate tools to answer the query")
    String chat(String userMessage);
}
```

`ResearchController.java`

```java
@RestController
@RequestMapping("/research")
public class ResearchController {
    private final SearchAssistant assistant;

    public ResearchController(ChatModel chatModel, ToolProvider tavilyToolProvider) {
        this.assistant = AiServices.builder(SearchAssistant.class)
                .chatModel(chatModel)
                .toolProvider(tavilyToolProvider)
                .build();
    }

    @RequestMapping("/chat")
    public String chat(@RequestParam String query) {
        return assistant.chat(query);
    }
}
```

When you hit this endpoint with `query=langchain4j features`, the flow is:

1.  The LLM (e.g., OpenAI) sees a tool named `tavily_search` is available.
2.  It decides to call it.
3.  LangChain4j routes that call to the running Node.js process via MCP.
4.  The MCP server performs the search and returns results.
5.  The LLM summarizes the results for you.

## Advanced: The SSE Transport

While STDIO is great for running local tools (like filesystem access or git integration), you might want to connect to a remote MCP server running in a Docker container or another cluster. For this, you use **SSE (Server-Sent Events)**. For this you need to use ***StreamableHttpMcpTransport*** instead of ***StdioMcpTransport***

## The Danger Zone: Security & “Vibe Coding”

MCP makes it incredibly easy to give an AI access to the real world — perhaps *too* easy.

If you connect a **Filesystem MCP Server** or **Google Drive MCP Server**, the LLM technically has permission to read, edit, and **delete** files. There have been instances where developers connected a GitHub MCP tool and asked the agent to “fix the repo,” only to have the agent attempt to create or delete branches autonomously.

**Best Practices:**

1.  **Least Privilege:** Example: for GitHub MCP, when generating access tokens (like the GitHub PAT), strictly limit scopes (e.g., read-only access).
2.  **Human-in-the-Loop:** For critical actions (like `delete_file` or `push_commit`), implement a confirmation step (we will cover this in our upcoming **"Production Readiness"** module).

## Summary

The Model Context Protocol (MCP) shifts AI development from “writing integration code” to “plugging in standard capabilities.”

-   **Interoperability:** Connect to any service that has an MCP server (GitHub, Slack, PostgreSQL, Google Drive).
-   **Decoupling:** Your application code doesn’t need to know the specifics of the GitHub API; it just acts as a client for the protocol.
-   **Standardization:** LangChain4j handles the handshake, transport, and JSON serialization automatically.

**Next Up:** In the next post, **“**[**Chat with Your Data**](../langchain4j-basic-rag-pipeline/)**,”** we will implement **RAG (Retrieval-Augmented Generation)** to ground our AI in reality.
