---
title: "Spring AI 101: Unlocking the Model Context Protocol (MCP) — Standardizing AI Tools"
description: "Give a Spring AI application access to external tools through MCP."
pubDate: "2026-01-11"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-unlocking-the-model-context-protocol-mcp-standardizing-ai-tools-8369e498e273"
tags: ["Java","AI agents","MCP"]
series: "spring-ai-101"
seriesOrder: 5
---

In our last post, **“**[**Empowering AI with Tools,**](../spring-ai-function-calling/)**”** we turned our Spring Boot application into an agent by giving it access to local Java methods using the `@Tool` annotation. This is powerful, but it has a limitation: you have to write every tool yourself.

What if you want your AI to search the web, read files from your computer, or query a Slack workspace? Writing those integrations from scratch is tedious.

Enter the [**Model Context Protocol**](https://modelcontextprotocol.io/docs/getting-started/intro) **(MCP)**.

Often described as a “*USB-C port for AI applications,*” MCP is an open standard that allows developers to build tools once and use them anywhere. In this installment of **Spring AI 101**, we will explore how Spring AI’s **MCP Client** allows your application to instantly plug into a growing ecosystem of ready-made tools.

## The MCP Architecture: Client, Server, and Host

Before writing code, it is helpful to understand the architecture, which decouples the AI model from the tools it uses:

-   **MCP Server:** A standalone process (running locally or remotely) that exposes specific tools, resources, or prompts. For example, the **Tavily Search MCP Server** exposes web search capabilities.
-   **MCP Client:** Your Spring AI application. It connects to the server and discovers available tools.
-   **Transport:** How they talk. This is usually **STDIO** (standard input/output for local processes) or **SSE** (Server-Sent Events for HTTP).

With Spring AI 1.1+, acting as an MCP Client is essentially a configuration task.

## Step 1: Dependencies

To get started, you need the MCP Client starter. This brings in the necessary infrastructure to negotiate with MCP servers.

**Maven (**`pom.xml`**):**

```xml
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-starter-mcp-client</artifactId>
</dependency>
```

**Gradle** (`build.gralde`)

```groovy
implementation 'org.springframework.ai:spring-ai-starter-mcp-client'
```

*Note: Ensure you are using the Spring AI 1.1.0 (or later) BOM to get the correct versions.*

## Step 2: Connecting to an MCP Server

Let’s say we want to give our AI the ability to search the live web. Instead of coding a Google Search service, we can use the pre-built [**Tavily Search MCP server**](https://docs.tavily.com/documentation/mcp).

In your `application.properties`, you configure the connection:

```properties
spring.ai.mcp.client.stdio.connections.tavily-search.command=npx
spring.ai.mcp.client.stdio.connections.tavily-search.args[0]=-y
spring.ai.mcp.client.stdio.connections.tavily-search.args[1]=tavily-mcp
spring.ai.mcp.client.stdio.connections.tavily-search.env.TAVILY_API_KEY=${TAVILY_API_KEY}
```

## What is happening here?

-   `stdio`: We are telling Spring AI to launch a local process and communicate via standard input/output.
-   `command` **/** `args`: This command (`npx -y tavily-mcp`) downloads and runs the MCP server instantly.
-   `env`: We pass necessary API keys to that server process.

Spring AI handles the lifecycle: it starts the process when your app starts, handshakes with it to discover the “Search” tool, and kills the process when your app stops.

## Step 3: Integrating with ChatClient

Spring AI automatically discovers tools from your configured connections and creates a `ToolCallbackProvider` bean. You just need to inject it and pass it to your `ChatClient`.

```java
@RestController
public class ResearchController {
      private final ChatClient chatClient;

      public ResearchController(ChatClient.Builder builder, ToolCallbackProvider mcpToolProvider) {
          this.chatClient = builder
                .defaultToolCallbacks(mcpToolProvider) // Registers MCP tools with the ChatClient
                .build();
      }

      @GetMapping("/research")
      public String research(@RequestParam String topic) {
          return chatClient.prompt()
                  .user("Find the latest news about " + topic + " and summarize it.")
                  .call()
                  .content();
      }
  }
}
```

When you hit this endpoint with `topic=Spring AI 1.1 features`, the flow is:

1.  The LLM (e.g., OpenAI) sees a tool named `tavily_search` is available.
2.  It decides to call it.
3.  Spring AI routes that call to the running Node.js process via MCP.
4.  The MCP server performs the search and returns results.
5.  The LLM summarizes the results for you.

## Advanced: The SSE Transport

While STDIO is great for running local tools (like filesystem access or git integration), you might want to connect to a remote MCP server running in a Docker container or another cluster. For this, you use **SSE (Server-Sent Events)**.

The configuration changes slightly, but your Java code remains exactly the same:

```properties
spring.ai.mcp.client.sse.connections.remote-weather-service.uri=http://localhost:8080/mcp/message
```

## Local vs. MCP: Which to Choose?

Now that you have two ways to define tools, which one should you use?

<figure>
<img src="../../images/medium/figure-94704852e64d81b825247209.png" alt="Local @Tool methods run in-process within one Spring app. MCP tools use a separate service and are reusable by other clients." width="1370" height="582" loading="lazy" decoding="async">
</figure>

## Conclusion

The Model Context Protocol represents a shift from “building everything yourself” to “plugging into an ecosystem.” By using the `spring-ai-starter-mcp-client`, you essentially future-proof your application, allowing it to easily adopt new capabilities as the community builds more MCP servers.

Now that our AI can interact with both our internal code (via `@Tool`) and the outside world (via MCP), we need to manage these interactions. In the next post, **"**[**The Advisors API**](../spring-ai-advisors/)**,"** we will look at how to intercept these requests to add logging, manage chat memory, and safeguard our prompts.
