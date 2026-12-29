---
title: "Exploring Windowing in Apache Flink: Tumbling, Sliding, Session, and Global Windows"
description: "Choose a window type for aggregating a continuous stream."
pubDate: "2024-12-25"
mediumUrl: "https://medium.com/@mohankumarsagadevan/exploring-windowing-in-apache-flink-tumbling-sliding-session-and-global-windows-f9b4d51d4076"
tags: ["Java","Streaming"]
series: "apache-flink"
seriesOrder: 4
---

Windowing is a powerful concept in Apache Flink’s DataStreams API that allows you to group a continuous stream of data into finite chunks based on certain conditions like time or count. This is essential for real-time applications that need aggregated results, such as counting events, computing averages, or detecting anomalies within a specific timeframe.

In this blog post, I’ll explain Windowing, its uses, and the different types of windowing mechanisms: Tumbling, Sliding, Session, and Global windows. We’ll also discuss Flink’s time characteristics namely Processing Time and Event Time and how they influence windowing.

## What Is Windowing and Why Use It?

Windowing breaks down infinite streams of data into manageable, finite sets. It’s particularly useful when:

-   You want to calculate metrics like sums, averages or counts over a specific duration.
-   You need to detect patterns or trends in real-time data streams.
-   Aggregating results for reporting or monitoring purposes.

For example, a streaming application might count the number of user clicks on a website every minute or monitor sensor readings to detect anomalies every five seconds.

## Window vs. WindowAll in Flink

In Flink, the **window** function operates on partitioned streams, meaning the data is grouped by keys before being windowed. This is ideal for use cases where you want to perform aggregations or computations for each key separately.

On the other hand, **windowAll** operates on non-partitioned streams, meaning all data is considered as part of a single group. This is suitable for scenarios where you want to compute global aggregations without partitioning by keys.

For example:

-   Use `window` when counting events for each user in a stream of user interactions.
-   Use `windowAll` when computing a total count of all events across all users.

## Types of Windows in Apache Flink

### 1\. Tumbling Windows

<figure>
<img src="../../images/medium/figure-8be9a42f1ee80016d394cd4f.png" alt="Five fixed windows divide events for three users into equal, non-overlapping intervals." width="650" height="400" loading="lazy" decoding="async">
<figcaption>source: internet</figcaption>
</figure>

Tumbling windows divide the stream into non-overlapping, contiguous chunks of time or count. Each element belongs to exactly one window.

**Example:** Count the number of events in 10-second fixed intervals.

**Java Code:**

```java
DataStream<String> input = env.socketTextStream("localhost", 9000);
DataStream<Tuple2<String, Integer>> wordCounts = input
    .map(new MapFunction<String, Tuple2<String, Integer>>() {
        @Override
        public Tuple2<String, Integer> map(String value) throws Exception {
            return new Tuple2<>(value, 1);
        }
    })
    .keyBy(value -> value.f0)
    .window(TumblingProcessingTimeWindows.of(Duration.ofSeconds(10)))
    .sum(1);
wordCounts.print();
```

### 2\. Sliding Windows

<figure>
<img src="../../images/medium/figure-b0d57ad4cd80016e36f47f65.png" alt="Four sliding windows overlap because each step advances less than the full window size." width="650" height="400" loading="lazy" decoding="async">
<figcaption>source: internet</figcaption>
</figure>

Sliding windows have a fixed size but can overlap. You specify the size of the window and the slide interval. An event can belong to multiple windows.

**Example:** Count events in 10-second windows that slide every 5 seconds.

**Java Code:**

```java
DataStream<Tuple2<String, Integer>> wordCounts = input
    .map(new MapFunction<String, Tuple2<String, Integer>>() {
        @Override
        public Tuple2<String, Integer> map(String value) throws Exception {
            return new Tuple2<>(value, 1);
        }
    })
    .keyBy(value -> value.f0)
    .window(SlidingProcessingTimeWindows.of(Duration.ofSeconds(10), Duration.ofSeconds(5)))
    .sum(1);
wordCounts.print();
```

### 3\. Session Windows

<figure>
<img src="../../images/medium/figure-8db3404ba0fe8aee019cea54.png" alt="Events are grouped into sessions separately for each user, with new sessions starting after an inactivity gap." width="650" height="400" loading="lazy" decoding="async">
<figcaption>source: internet</figcaption>
</figure>

Session windows group events into a single window, separated by periods of inactivity (the session gap). Streaming starts whenever input starts flowing and closes when input is not flowing for a certain period. These windows are dynamic and not fixed in size.

**Example:** Count user activity during a session with a 15-second gap.

**Java Code:**

```java
DataStream<Tuple2<String, Integer>> sessionCounts = input
    .map(new MapFunction<String, Tuple2<String, Integer>>() {
        @Override
        public Tuple2<String, Integer> map(String value) throws Exception {
            return new Tuple2<>(value, 1);
        }
    })
    .keyBy(value -> value.f0)
    .window(ProcessingTimeSessionWindows.withGap(Duration.ofSeconds(15)))
    .sum(1);
sessionCounts.print();
```

> **Note:** All window functions explained so far have an inbuilt trigger that is triggered after the specified time window has been reached.

### 4\. Global Windows

<figure>
<img src="../../images/medium/figure-4e0e608183fd53d9fada7fb2.png" alt="Event arrivals for three users, plotted against time before session windows are applied." width="650" height="400" loading="lazy" decoding="async">
<figcaption>source: internet</figcaption>
</figure>

Global windows collect all elements in a single window and need an explicit trigger condition (like a count or time) to process the aggregated data.

**Example:** Process data after every 100 elements.

**Java Code:**

```java
DataStream<Tuple2<String, Integer>> globalCounts = input
    .map(new MapFunction<String, Tuple2<String, Integer>>() {
        @Override
        public Tuple2<String, Integer> map(String value) throws Exception {
            return new Tuple2<>(value, 1);
        }
    })
    .keyBy(value -> value.f0)
    .window(GlobalWindows.create())
    .trigger(CountTrigger.of(100)) // explicit trigger that sums every 100 records
    .sum(1);
globalCounts.print();
```

## Time Characteristics in Flink

Windowing relies on time to define boundaries. Flink supports three primary time characteristics:

1.  **Processing Time**

-   Refers to the system time when an event is processed.
-   Simple and low-latency.
-   May lead to inaccuracies if events arrive late.

**2\. Event Time**

-   Refers to the timestamp attached to the event at its source.
-   Requires proper handling of out-of-order events using watermarks.
-   Accurate for real-world applications with delays.

**3\. Ingestion Time**

-   Refers to the time when an event enters the Flink system.
-   Balances between the simplicity of Processing Time and the accuracy of Event Time.
-   Useful in scenarios where event timestamps are unavailable but some ordering is needed.

**Pros and Cons:**

<figure>
<img src="../../images/medium/figure-dd2cafa0dd68b160d5092df6.png" alt="Processing time is simple but can miss late events. Event time handles lateness with added cost. Ingestion time trades accuracy for simplicity." width="773" height="130" loading="lazy" decoding="async">
</figure>

## Wrapping Up

Windowing is a cornerstone of stream processing in Flink, enabling developers to extract meaningful insights from continuous data streams. By leveraging Tumbling, Sliding, Session, or Global windows, and understanding time characteristics, you can design robust real-time applications.

In the [next](../apache-flink-event-time/) post, we’ll explore using Event Time by setting Watermarks and how they handle late events. Stay tuned!
