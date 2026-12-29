---
title: "LangChain4j 101: Orchestrating Workflows: The langchain4j-agentic Module — Part 2"
description: "Extend basic agent workflows with routing, feedback loops, and more flexible orchestration."
pubDate: "2026-02-08"
mediumUrl: "https://medium.com/@mohankumarsagadevan/langchain4j-101-orchestrating-workflows-the-langchain4j-agentic-module-part-2-d6a3031ae0ea"
tags: ["Java","AI agents"]
series: "langchain4j-101"
seriesOrder: 9
---

In our [previous](../langchain4j-agent-workflows-part-1/) post, we explored the basics of the `langchain4j-agentic` module, building simple **Sequential** and **Parallel** workflows. These are great for deterministic "Assembly Line" tasks where Step A always leads to Step B.

But the real world is rarely linear. Sometimes you need to make decisions (**Conditionals**), retry tasks until they are perfect (**Loops**), or let an AI manage a dynamic team of experts (**Supervision**).

In this post, we will dive deep into these advanced orchestration patterns to build truly adaptive AI systems

## 1\. The Fork in the Road: Conditionals (`@ConditionalAgent`)

Sequential chains assume every step is necessary. A **Conditional Agent** allows your workflow to branch based on data present in the `AgenticScope`. Think of it as an `if/else` block for your AI workforce.

### The Scenario: Customer Support Assistant

Imagine a customer support workflow:

-   If user requests for ‘refund’ related query, redirect them to Refund Customer support team
-   If user requests for ‘Product’ related query, redirect them to Product Customer support team

```java

// Define the Agents
public interface CustomerSupportTools {

    interface ClassifierAgent {
        @Agent(outputKey = "category")
        @UserMessage("Classify: '{{query}}'. Return exactly: REFUND or PRODUCT.")
        String classify(@V("query") String query);
    }

    interface RefundAgent {
        @Agent(outputKey = "response")
        @SystemMessage("You are a customer service support agent intended for responding tasks related to refund queries." +
                "Respond to customer query")
        String respondToQuery(String query);

    }

    interface ProductAgent {
        @Agent(outputKey = "response")
        @SystemMessage("You are a customer service support agent intended for responding tasks related to product queries." +
                "Respond to customer query")
        String respondToQuery(String query);
    }
}

CustomerSupportTools.ClassifierAgent classifierAgent = AgenticServices.agentBuilder(CustomerSupportTools.ClassifierAgent.class)
        .chatModel(chatModel)
        .build();

CustomerSupportTools.RefundAgent refundAgent = AgenticServices.agentBuilder(CustomerSupportTools.RefundAgent.class)
        .chatModel(chatModel)
        .build();

CustomerSupportTools.ProductAgent productAgent = AgenticServices.agentBuilder(CustomerSupportTools.ProductAgent.class)
        .chatModel(chatModel)
        .build();

// Conditional Agent that decides which agent to send request to

UntypedAgent customerSupportRouter = AgenticServices.conditionalBuilder()
        .subAgents(agenticScope -> "REFUND".equals(agenticScope.readState("category")), refundAgent)
        .subAgents(agenticScope -> "PRODUCT".equals(agenticScope.readState("category")), productAgent)
        .build();

// Based on ClassiferAgent output, 'customerSupportRouter' decides which support agent to call
UntypedAgent customerSupportAssistant = AgenticServices.sequenceBuilder()
        .subAgents(classifierAgent, customerSupportRouter)
        .outputKey("response")
        .build();

public static void main(String[] args) {
    ResultWithAgenticScope<String> result = customerSupportAssistant.invokeWithAgenticScope(
                  Map.of("query", "what is the store refund policy")); // Calls Refund agent
    System.out.println(result.result());
}
```

**Deep Dive:** The `customerSupportAssistant` is a sequential agent designed to handle customer queries by first classifying them and then routing them to the appropriate specialized agent. Here’s the breakdown of its workflow:

-   `ClassifierAgent`: When a customer submits a query, it’s first processed by the ClassifierAgent. This agent’s sole purpose is to categorize the query as either “REFUND” or “PRODUCT”.
-   `customerSupportRouter`: Based on the classification, a conditional router directs the query to one of two specialized agents:
-   `RefundAgent`: If the query is classified as “REFUND,” it’s handled by this agent, which is designed to address refund-related issues.
-   `ProductAgent`: If the query is classified as “PRODUCT,” it’s handled by this agent, which is equipped to answer product-specific questions.

The final output is the response from whichever specialized agent handled the query.

## 2\. Try, Try Again: Loops (`@LoopAgent`)

LLMs don’t always get it right the first time. A **Loop Agent** allows a sub-workflow to repeat itself until a specific exit criteria is met. This is crucial for tasks requiring iteration, self-correction, or refinement.

### The Scenario: The Iterative Researcher

We want a `coder` agent to generate code for provided spec. A second `review` agent reviews the code as “Approved” or “Failed”. If the review is “Failed”, the third `editor` agent updates the code and sends it back for review.

```java
public interface CodingTools {

    interface Coder {
        @UserMessage("Write code for {{spec}}. Previous feedback: {{feedback}}")
        @Agent(outputKey = "code")
        String writeCode(@V("spec") String spec, @V("feedback") String feedback);
    }

    interface Reviewer {
        @UserMessage("Review this code: {{code}}. Return APPROVED or FAILED.")
        @Agent(outputKey = "review_status")
        String review(@V("code") String code);
    }

    interface Editor {
        @UserMessage("Edit this code: {{code}}")
        @Agent(outputKey = "code")
        String edit(@V("code") String code);
    }
}

CodingTools.Coder coder = AgenticServices.agentBuilder(CodingTools.Coder.class)
        .chatModel(chatModel)
        .build();

CodingTools.Reviewer reviewer = AgenticServices.agentBuilder(CodingTools.Reviewer.class)
        .chatModel(chatModel)
        .build();

CodingTools.Editor codeEditor = AgenticServices.agentBuilder(CodingTools.Editor.class)
        .chatModel(chatModel)
        .build();

UntypedAgent codingRouter = AgenticServices.loopBuilder()
        .subAgents(reviewer, codeEditor)
        .outputKey("review_status")
        .exitCondition(agenticScope -> agenticScope.readState("review_status").equals("APPROVED"))
        .maxIterations(1) // To avoid infinite loops
        .build();

UntypedAgent codingAssistant = AgenticServices.sequenceBuilder()
        .subAgents(coder, codingRouter)
        .outputKey("code")
        .build();

public static void main(String[] args) {
    ResultWithAgenticScope<String> result = codingAssistant.invokeWithAgenticScope(
                  Map.of("spec", "write python code counting from 1 to 10"
                         "feedback", ""));
    System.out.println(result.result());
}
```

**Deep Dive:** The `codingAssistant` is a sequential agent that orchestrates a coding and review process. Here’s how it works:

-   `Coder`: It begins with the Coder agent, which writes the initial code based on a given specification (spec) and any previous feedback.
-   `Coding Router`: The generated code is then passed to a codingRouter, which is a loop designed for review and refinement. This loop includes:
-   `Reviewer`: This agent inspects the code and returns a status of either “APPROVED” or “FAILED.”
-   `Editor`: If the review fails, the Editor agent modifies the code.  
    The loop is configured to run for a maximum of one iteration, meaning the code gets one chance at review and editing. The final output of the `codingAssistant` is the approved or edited code.

## 3\. The Boss: Supervision (`@SupervisorAgent`)

Conditionals and loops are powerful, but they are still “hard-coded” logic paths defined by us developers.

**Supervision** is where things get truly autonomous. A Supervisor is a meta-agent. It doesn’t do the work itself. Instead, it is given a goal and a roster of “worker” agents. The Supervisor decides *which* worker to call next based on the current state of the conversation, and it can call them in any order it sees fit until the goal is achieved.

### The Scenario: Financial Research Supervisor

We have two separate workers who can obtain information related to a specific company (News Agent) or obtain stock price of that company (Stock Agent). The user might say something vague like, “Can i invest in Apple now?”, the Supervisor needs to figure out that it should call ‘News Agent’ to obtain latest financial details related and call ‘Stock Agent’ for current stock price and its analysis. With both agents results, It provides an analysis on whether to buy or not.

```java
public interface SupervisorTools {

    interface StockTool {
        @UserMessage("Get price for {{symbol}}")
        @Agent(description = "Gets the current stock price for a given symbol.", outputKey = "price")
        String getPrice(@V("symbol") String symbol);
    }

    interface NewsTool {
        @UserMessage("Get news for {{company}}")
        @Agent(description = "Gets recent news headlines for a company.", outputKey = "news")
        String getNews(@V("company") String company);
    }
}

SupervisorTools.NewsTool news = AgenticServices.agentBuilder(SupervisorTools.NewsTool.class)
        .chatModel(chatModel)
        .build();

SupervisorTools.StockTool stock = AgenticServices.agentBuilder(SupervisorTools.StockTool.class)
        .chatModel(chatModel)
        .build();

UntypedAgent supervisorAssistant = AgenticServices.supervisorBuilder()
        .subAgents(news, stock)
        .chatModel(chatModel)
        .responseStrategy(SupervisorResponseStrategy.SUMMARY)
        .build();

public static void main(String[] args) {
    ResultWithAgenticScope<String> result = supervisorAssistant.invokeWithAgenticScope(
                  Map.of("query", "Can i invest in Apple now?"));
    System.out.println(result.result());
}
```

**Deep Dive:** The `supervisorAssistant` is a specialized SupervisorAgent that intelligently delegates tasks to a set of sub-agents and summarizes their findings. It is designed to handle queries related to financial information by leveraging specialized tools for news and stock prices.

***Components***:

-   `SupervisorAgent`: This agent acts as a manager, determining which sub-agent is best suited to handle a given query.
-   `Sub-Agents`:  
    \- `NewsTool`: Fetches recent news headlines for a specified company.  
    \- `StockTool`: Retrieves the current stock price for a given stock symbol.
-   `responseStrategy`: The supervisorAssistant is configured with *SupervisorResponseStrategy.SUMMARY*, which means it will generate a consolidated summary of the results from its sub-agents rather than returning raw data.

***Workflow***:

-   When a query is sent to the supervisorAssistant, it analyzes the request to determine which sub-agent (NewsTool or StockTool) is the most appropriate.
-   It then invokes the selected sub-agent to perform the task (e.g., get news for “Google” or get the price for “GOOGL” or both).
-   Once the sub-agent returns its result, the supervisorAssistant takes that output and creates a summarized, user-friendly response.

## 4\. Combining Patterns: The “Compound Agent”

The true power of `langchain4j-agentic` is composability.

-   You can put a **Loop** inside a **Conditional**.
-   You can register a **Sequential Chain** as a tool for a **Supervisor**.

For example, you could have a Supervisor that delegates to a “Coding Specialist.” That “Coding Specialist” isn’t just a single prompt — it’s actually a robust **Writer/Critic Loop** wrapped up as a single agent. The Supervisor doesn’t know it’s a loop; it just knows it gets high-quality code back. More information on Supervisor agent can be found in langchain documentation [here](https://docs.langchain4j.dev/tutorials/agents/#pure-agentic-ai)

## Conclusion

By mastering these control flow patterns, you move beyond simple chatbots to building resilient AI systems.

• **Conditionals**: Handle branching logic and sentiment routing.

• **Loops**: Enable self-correction and quality assurance.

• **Supervisor**: Unlocks dynamic planning for complex, undefined tasks.

**Next Up:** As we build these complex webs of agents, debugging becomes a nightmare. In the next post, **“Observability: Tracing the Chain of Thought,”** we will visualize exactly what your agents are thinking using OpenTelemetry and Grafana.
