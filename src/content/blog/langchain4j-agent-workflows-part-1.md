---
title: "LangChain4j 101: Orchestrating Workflows: The langchain4j-agentic Module — Part 1"
description: "Use the langchain4j-agentic module to compose sequential and parallel workflows."
pubDate: "2026-02-01"
mediumUrl: "https://medium.com/@mohankumarsagadevan/langchain4j-101-orchestrating-workflows-the-langchain4j-agentic-module-part-1-e06fa463d8c1"
tags: ["Java","AI agents"]
series: "langchain4j-101"
seriesOrder: 8
---

In our previous posts, we built individual chatbots, gave them tools, and connected them to data. But what if a task is too complex for a single prompt? What if you need a team of AI experts — a researcher, a writer, and an editor — to collaborate on a single project?

This is **Agent Orchestration**.

This module introduces a powerful new paradigm for building **Agentic Workflows**. Unlike standard AI Services, which are stateless and isolated, Agentic workflows share a “Brain” (the `AgenticScope`) that allows multiple agents to read, write, and collaborate on a shared state without tight coupling.

## The Core Concept: `AgenticScope`

Before we build a workflow, we must understand how agents share data. In a standard `@AiService` call, data flows in as a parameter and out as a return value.

In an agentic workflow, multiple agents need access to a shared context. LangChain4j introduces the **AgenticScope**. Think of this as a “Blackboard” or a shared map where all inputs, intermediate results, and final outputs are stored. Every agent in the workflow can read from and write to this scope

The framework offers two primary ways to define agents:

1.  **Untyped Agents:** These are dynamic and flexible. They operate on the `AgenticScope` using string keys. They are defined programmatically using `AgenticServices.agentBuilder()`. This is ideal for scenarios where agent structure is data-driven or defined at runtime.
2.  **Typed Agents:** These use Java interfaces annotated with `@Agent`. They provide type safety and fit naturally into the Spring service layer pattern. However, for complex orchestrations involving shared state across many steps, the `UntypedAgent` provides more direct access to the `AgenticScope`.

## Sequential Agents builder

Let us implement a fundamental agent where **Agent A** produces an output, which becomes the input for **Agent B**.

1.  **Dependencies**

**Maven (**`pom.xml`**):**

```xml
<dependency>
    <groupId>dev.langchain4j</groupId>
    <artifactId>langchain4j-agentic</artifactId>
</dependency>
```

**Gradle (**`build.gradle`**):**

```bash
dependencies {
 implementation "dev.langchain4j:langchain4j-agentic"
}
```

**2\. The Code: A Multi-Agent Writing Team**

Let’s define Blog Agent where three autonomous agents collaborate to write a blog post.

```java
import dev.langchain4j.agentic.Agent;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

public interface BlogPostTools {

    // Agent 1: The Writer
    // Reads 'topic' from scope, writes result to 'draft'
    interface Writer {
        @Agent(outputKey = "draft")
        @UserMessage("Write a concise 100-word blog post about {{topic}}.")
        String writeDraft(@V("topic") String topic);
    }

    // Agent 2: The Editor
    // Reads 'draft' from scope, writes result to 'critique'
    interface Editor {
        @Agent(outputKey = "critique")
        @UserMessage("""
        Critique the following draft. Point out logical errors and tone issues.
        Draft: {{draft}}
        """)
        String critiqueDraft(@V("draft") String draft);
    }


    // Agent 3: The Publisher
    // Reads 'draft' and 'critique', produces the final output to 'final_post'
    interface Publisher {
        @Agent(outputKey = "final_post")
        @UserMessage("""
        Rewrite the draft based on the critique. 
        Format it as clean HTML.
        
        Original Draft: {{draft}}
        Critique: {{critique}}
        """)
        String finalizePost(@V("draft") String draft, @V("critique") String critique);
    }
}
```

-   ***Writer***: Generates a concise 100-word blog post draft based on a given topic.
-   ***Editor***: Critiques the generated draft, identifying logical errors and tone issues.
-   ***Publisher***: Rewrites the draft incorporating the critique and formats the final result as clean HTML.

`@Agent` marks the method as an AI task, while `outputKey` designates the shared memory key where the result is stored for subsequent agents to access.

**3\. Orchestrate the Workflow**

Now, we use the `AgenticServices` builder to wire them together.

```java
import dev.langchain4j.agentic.AgenticServices;
import dev.langchain4j.agentic.UntypedAgent;
import dev.langchain4j.agentic.scope.ResultWithAgenticScope;
import dev.langchain4j.model.chat.ChatModel;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/logb")
public class BlogChatController {

    private final UntypedAgent writingAssistant;

    public BlogChatController(ChatModel chatModel) {
        WriterAgentTools.Writer writer = AgenticServices.agentBuilder(BlogPostTools.Writer.class)
                .chatModel(chatModel)
                .build();

        WriterAgentTools.Editor editor = AgenticServices.agentBuilder(BlogPostTools.Editor.class)
                .chatModel(chatModel)
                .build();

        WriterAgentTools.Publisher publisher = AgenticServices.agentBuilder(BlogPostTools.Publisher.class)
                .chatModel(chatModel)
                .build();

        writingAssistant = AgenticServices.sequenceBuilder()
                .subAgents(writer, editor, publisher)
                .outputKey("final_post")
                .build();
    }

    @GetMapping("/write-post")
    public String writePost(@RequestParam String topic) {
        ResultWithAgenticScope<String> result = writingAssistant.invokeWithAgenticScope(Map.of("topic", topic));
        return result.result();
    }
}
```

We use the `sequenceBuilder` method from `AgenticServices`. This builder creates a composite agent that wraps the sub-agents *writer*, *editor* and *publisher*

**Deep Dive:** When `invokeWithAgenticScope` is called, LangChain4j initializes an `AgenticScope` with `{"topic": "..."}`.

1.  **Writer** runs. It reads `topic`. It adds `draft` to the scope.
2.  **Editor** runs. It reads `draft` (now available). It adds `critique`.
3.  **Publisher** runs. It reads `draft`and `critique` ,produces html output in `final_post`. The beauty of the `AgenticScope` is that the **Publisher** could also access `topic` if it needed to verify the draft against the original request, simply by adding `{{topic}}` to its prompt template. The state persists across the entire chain.
4.  **ResultWithAgenticScope.result()**: Contains the final output string (the “final\_post” HTML) which you return to the API caller.
5.  **ResultWithAgenticScope.agenticScope()**: It holds the entire context map (containing “topic”, “draft”, “critique”, and “final\_post”). This allows you to inspect intermediate steps or debug the agent’s thought process if needed.

## Parallel Agent Builder

While sequential chains are powerful, they suffer from additive latency. If Agent A takes 3 seconds and Agent B takes 3 seconds, the chain takes 6 seconds. In scenarios where sub-tasks are independent, **Parallel Execution** is essential for performance optimization. For example if you are planning a travel itinerary, you can check **Hotel Availability** and **Flight Prices** at the same time.

1.  **The Code: A Multi-Agent Travel Team**

```java
import dev.langchain4j.agentic.Agent;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;

public interface TravelPlannerTools {

    // Flight Agent that fetches flight details for provided destination and dates and writes output to 'flight_options'
    public interface FlightExpert {
        @UserMessage("Find 3 flight options to {{destination}} for dates {{dates}}.")
        @Agent(outputKey = "flight_options")
        String findFlights(@V("destination") String dest, @V("dates") String dates);
    }

    // Hotel Agent that fetches hotel details for provided destination and dates and writes output to 'hotel_options'
    public interface HotelExpert {
        @UserMessage("Find 3 hotel options in {{destination}} for dates {{dates}}.")
        @Agent(outputKey = "hotel_options")
        String findHotels(@V("destination") String dest, @V("dates") String dates);
    }
}
```

-   ***FlightExpert***: Fetches flight details for provided destination and dates
-   ***HotelExpert***: Fetches hotel details for provided destination and dates

**2.** **Orchestrate the Workflow**

```java
import dev.langchain4j.agentic.AgenticServices;
import dev.langchain4j.agentic.UntypedAgent;
import dev.langchain4j.agentic.scope.ResultWithAgenticScope;
import dev.langchain4j.model.chat.ChatModel;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/travel")
public class TravelAgentController {
    private final UntypedAgent travelAssistant;

    public TravelAgentController(ChatModel chatModel) {
        TravelPlannerTools.FlightExpert flightExpert = AgenticServices.agentBuilder(TravelPlannerTools.FlightExpert.class)
                .chatModel(chatModel)
                .build();

        TravelPlannerTools.HotelExpert hotelExpert = AgenticServices.agentBuilder(TravelPlannerTools.HotelExpert.class)
                .chatModel(chatModel)
                .build();

        travelAssistant = AgenticServices.parallelBuilder()
                .subAgents(flightExpert, hotelExpert)
                .output(scope -> {
                    // combines output from hotel and flight agent
                    String flights = (String) scope.readState("flight_options");
                    String hotels = (String) scope.readState("hotel_options");
                    return "Travel Plan:\n" + flights + "\n" + hotels;
                })
                .outputKey("travel_options")
                .build();
    }

    @GetMapping("/travel-plan")
    public String travelPlan(@RequestParam String destination, @RequestParam String dates) {
        ResultWithAgenticScope<String> result = travelAssistant.invokeWithAgenticScope(
                Map.of("destination", destination,
                        "dates", dates));
        return result.result();

    }
}
```

We use the `parallelBuilder` method from `AgenticServices`. This builder creates a composite agent that wraps the sub-agents *flightExpert* and *hotelExpert*

-   **FlightExpert**: Finds flight options.
-   **HotelExpert**: Finds hotel options.

Both sub agents run in parallel. Once both agents finish, it executes a custom output function (a lambda) that reads keys “flight\_options” and “hotel\_options” from shared scope and combines them into a single string which gets set in output key ‘travel\_options’

## Conclusion

This concludes part 1 of our langchain4j agentic module where we have mastered **Sequential** and **Parallel** workflows. In our next post, we will tackle the most complex and powerful orchestration patterns: **Conditionals, Loops, and Supervision**. We’ll explore how to build agents that can self-correct, dynamically choose their own paths based on data, and manage sub-agents under a supervisor’s watchful eye
