---
title: "Spring AI 101: Evaluating AI Responses — Ensuring Accuracy and Relevancy"
description: "Evaluate whether a retrieval-augmented answer is relevant and grounded in the source material."
pubDate: "2026-01-24"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-evaluating-ai-responses-ensuring-accuracy-and-relevancy-769ad95cf865"
tags: ["Java","RAG","Evaluation"]
series: "spring-ai-101"
seriesOrder: 9
---

In our previous post, **“**[**Building a RAG Pipeline**](../spring-ai-question-answer-advisor/)**,”** we successfully connected our Large Language Model (LLM) to a Vector Database. We can now retrieve documents and generate answers based on proprietary data.

But there is a lingering problem: **How do we know if the answer is actually correct?**

Unlike traditional software, where `2 + 2` always equals `4`, generative AI is non-deterministic. If you ask an LLM the same question twice, you might get different phrasing. Traditional unit tests using `assertEquals` fail here because "The sky is blue" and "The color of the sky is blue" are totally different strings, even if they mean the same thing.

To solve this, Spring AI introduces **Evaluators**. This technique, often called **“LLM-as-a-Judge,”** uses an AI model to grade the response of another AI model.

## The Evaluator Interface

Spring AI provides the `Evaluator` interface to standardize how we test AI responses. It provides pre-built implementations to handle the two most common failure modes in RAG applications:

1.  **Irrelevance:** The AI answers a question you didn’t ask.
2.  **Hallucination:** The AI makes up facts not found in the source documents.

## Setting up the Evaluator Client

While you can use the same model (e.g., GPT-4o) for both generating answers and evaluating them, it is often better to use a model optimized for evaluation.

A popular choice is [`bespoke-minicheck`](https://huggingface.co/bespokelabs/Bespoke-MiniCheck-7B), a model specifically trained to detect hallucinations. However, for simplicity, we can reuse our existing OpenAI or Ollama connection.

We start by creating a specific `ChatClient` for our evaluators:

```java
@Bean
public ChatClient evaluationChatClient(ChatClient.Builder builder) {
    return builder.build();
}
```

## 1\. The Relevancy Evaluator

The `RelevancyEvaluator` checks if the AI's response is actually relevant to the user's query.

Imagine a user asks, *“What is the refund policy?”* and the AI responds, *“Lions are the kings of the jungle.”* This is a factually true statement, but it is a terrible answer.

Here is how we implement a test using `RelevancyEvaluator`:

```java
@Autowired
ChatClient contentGenerator; // Your RAG ChatClient

@Test
void testResponseRelevancy() {
    // 1. Setup the Evaluator
    RelevancyEvaluator evaluator = new RelevancyEvaluator(chatClient.mutate());
    // 2. Ask the RAG system a question
    String query = "Code of conduct";
    String answer = chatClient.prompt(query).call().content();

    // 3. Evaluate
    EvaluationRequest request = new EvaluationRequest(query, Collections.emptyList(), answer);
    EvaluationResponse evaluation = evaluator.evaluate(request);
    // 4. Assert
    assertTrue(evaluation.isPass(), "Response was not relevant to the query");
}
```

If the response addresses the prompt, `isPass()` returns `true`. If the AI goes off-topic, it returns `false`.

## 2\. The Fact-Checking Evaluator

The `FactCheckingEvaluator` is crucial for RAG. It verifies that the answer is supported by the **Context** (the documents retrieved from your Vector Store).

If your policy document says *“Refunds are allowed within 30 days,”* and the AI says *“You can get a refund anytime,”* this evaluator will flag it as a hallucination.

To use this, we must capture the documents retrieved during the RAG process. Spring AI stores these in the `ChatResponse` metadata.

```java
@Autowired
VectorStore vectorStore;

@Test
void testHallucinations() {
    // 1. Setup the Evaluator
    FactCheckingEvaluator evaluator = new FactCheckingEvaluator(contentGenerator.mutate());
    // 2. Perform RAG generation
    String query = "What is the refund window?";
    ChatResponse response = contentGenerator.prompt(query)
            .advisors(new QuestionAnswerAdvisor(vectorStore))
            .call()
            .chatResponse();
    String answer = response.getResult().getOutput().getContent();
    // 3. Extract the context documents used by the Advisor
    List<Document> retrievedDocs = response.getMetadata().get(QuestionAnswerAdvisor.RETRIEVED_DOCUMENTS);
    if (retrievedDocs == null) {
        retrievedDocs = Collections.emptyList();
        System.err.println("WARNING: No documents found in response metadata. RAG evaluation may be inaccurate.");
    }
    // 4. Evaluate: Does the context support the answer?
    EvaluationRequest request = new EvaluationRequest(query, retrievedDocs, answer);
    EvaluationResponse evaluation = evaluator.evaluate(request);
    
    // 5. Assert
    assertTrue(evaluation.isPass(), "The model hallucinated info not found in documents");
}
```

This ensures your application adheres to the “Golden Rule” of RAG: **Answer using ONLY the provided context**.

## Advanced: Recursive Advisors for Self-Correction

Starting with Spring AI 1.1, you can take evaluation a step further using **Recursive Advisors**. Instead of just failing a test, you can use evaluators *during* the chat flow to self-correct.

If an evaluator detects a hallucination, the Recursive Advisor can loop back, feed the error to the LLM, and ask it to try again — all before the user ever sees the bad response.

Here is the code example for implementing **Recursive Advisors**, which enables self-correcting workflows in Spring AI 1.1+.

This pattern allows an advisor to inspect the model’s response, determine if it meets specific criteria (e.g., validity, factual accuracy), and if not, feed the error back to the model for a retry — all within a single API call from the user’s perspective.

### 1\. The Generic Recursive Pattern

To implement self-correction, your advisor needs to loop by creating a copy of the advisor chain and invoking it again with a modified prompt.

```java
public class SelfCorrectionAdvisor implements CallAdvisor {
  private final int maxRetries;
    public SelfCorrectionAdvisor(int maxRetries) {
        this.maxRetries = maxRetries;
    }
    @Override
    public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
        // 1. Initial Call: Send request to the LLM
        ChatClientResponse response = chain.nextCall(request);
        int attempt = 0;
        // 2. Evaluation Loop: Check if the response meets criteria
        while (!isValid(response) && attempt < maxRetries) {
            attempt++;
            // 3. Construct Feedback: Create a new prompt including the error
            String feedback = "The previous response was invalid because [...]. Please try again.";
            ChatClientRequest retryRequest = request.mutate()
                    .prompt(request.prompt().augmentUserMessage(feedback))
                    .build();
            // 4. Recursive Call: Re-invoke the chain with the new request
            // chain.copy(this) ensures we only re-execute downstream advisors/model
            response = chain.copy(this).nextCall(retryRequest);
        }
        return response;
    }
    private boolean isValid(ChatClientResponse response) {
        // Implement validation logic (e.g., check JSON schema, verify facts, etc.)
        return true;
    }
    @Override
    public int getOrder() {
        return 0; // High priority to wrap other advisors
    }
    @Override
    public String getName() {
        return "SelfCorrectionAdvisor";
    }
}
```

### 2\. Concrete Example: `StructuredOutputValidationAdvisor`

Spring AI includes a built-in recursive advisor specifically for correcting malformed JSON. If the LLM returns invalid JSON that doesn’t match your Java Record schema, this advisor automatically loops back to the model with the parsing error, asking it to fix the format.

```java
// 1. Define your strict data structure
public record ActorFilms(String actor, List<String> movies) {}
// 2. Configure the Recursive Advisor
var validationAdvisor = StructuredOutputValidationAdvisor.builder()
    .outputType(ActorFilms.class) // The target schema
    .maxRepeatAttempts(3)         // How many times to self-correct
    .build();
// 3. Use it in the ChatClient
var chatClient = ChatClient.builder(chatModel)
    .defaultAdvisors(validationAdvisor)
    .build();
// 4. Execution
// If the LLM returns bad JSON, the advisor intercepts it, sends the error back,
// and retries transparently.
ActorFilms actorFilms = chatClient.prompt()
    .user("Generate the filmography for Tom Hanks")
    .call()
    .entity(ActorFilms.class);
```

**Key Takeaways:**

-   `chain.copy(this)`: This method creates a new chain starting *after* the current advisor, preventing infinite recursion of the current advisor itself while ensuring downstream advisors (like logging or token counting) run for every retry.
-   **Cost Implication**: Each loop in the recursion incurs a new API call to the LLM, consuming additional tokens. Always set a strict `maxRetries` limit.

## Conclusion

By integrating **Relevancy** and **Fact-Checking** evaluators into your CI/CD pipeline, you move from “hoping” your AI works to “knowing” it works. You can confidently upgrade models or change prompts, knowing that your evaluators will catch regressions in accuracy or tone.

This concludes our core [**Spring AI 101**](https://mohankumarsagadevan.medium.com/list/spring-ai-101-078cd80f25a7) series! We have journeyed from:

1.  **ChatClient** Basics
2.  **Prompt Templates**
3.  **Structured Output** (JSON/Beans)
4.  **Tools** (Function Calling)
5.  **RAG Pipelines** (ETL & Vector Stores)
6.  **Evaluation**

Find the code examples for this series on GitHub [***here***](https://github.com/mohankumar27/spring_ai_101)

You now have a complete toolkit to build production-grade, intelligent Java applications. Happy coding!
