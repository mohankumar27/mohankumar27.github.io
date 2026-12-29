---
title: "Exploring Event Time Windowing in Apache Flink"
description: "Use timestamps and watermarks to process events that arrive out of order."
pubDate: "2024-12-28"
mediumUrl: "https://medium.com/@mohankumarsagadevan/exploring-event-time-windowing-in-apache-flink-d1bcdfd4784b"
tags: ["Java","Streaming"]
series: "apache-flink"
seriesOrder: 5
---

Handling time-sensitive data is crucial in stream processing. Apache Flink’s Event Time Windowing is a powerful feature that allows developers to process events based on their actual occurrence time (event time), rather than when they are processed by the system. This blog delves into Event Time Windowing, Watermarks, and handling late events with detailed Java examples to make the concepts clear and actionable.

## What Is Event Time Windowing?

Event Time Windowing processes streams of data based on the timestamps assigned to the events at their source. Unlike processing time (system clock), event time ensures accuracy in scenarios where events may arrive late or out-of-order, such as:

**Use Cases:**

-   Stock market analysis where trades may arrive late but need to be processed in sequence.
-   Log processing systems where logs from different servers may not be synchronized.
-   IoT data streams where devices transmit data at irregular intervals.

Event Time Windowing is essential for applications where temporal correctness is a priority.

## Understanding Watermarks

Watermarks are a mechanism in Flink to handle out-of-order events effectively. A watermark is a timestamp that indicates that no event with a timestamp earlier than the watermark will arrive in the stream. Watermarks help Flink decide when to close a window and compute its results.

**Watermarks in Action:**

Imagine a stock market stream where trades have timestamps. Some trades might be delayed due to network latency. By generating watermarks, Flink ensures that these late trades are accounted for within a specified threshold.

<figure>
<img src="../../images/medium/figure-278c6ce3ef92a55a24876f02.png" alt="Events inside a tumbling window are accepted. Late events are processed within the allowed interval and rejected after it." width="551" height="381" loading="lazy" decoding="async">
<figcaption>Event Time Window with Late Arriving Events</figcaption>
</figure>

**Input Stream Format**

The input stream for the Java examples is assumed to be a stock market data stream obtained from some Stock API in the following format: `[Timestamp, stock_symbol, stock_name, price]`

-   **Timestamp:** Epoch time in milliseconds.
-   **stock\_symbol:** Unique ticker symbol of the stock (e.g., AAPL for Apple).
-   **stock\_name:** Full name of the stock (e.g., Apple Inc.).
-   **price:** Current price of the stock.

**Java Example:**

```java
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.api.java.tuple.Tuple4;
import org.apache.flink.streaming.api.windowing.assigners.TumblingEventTimeWindows;

import java.time.Duration;

public class EventTimeExample {
    public static void main(String[] args) throws Exception {
        // Set up the StreamExecutionEnvironment, which serves as the starting point of the Flink program
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        DataStream<Tuple4<Long, String, String, Double>> stockData = env.socketTextStream("localhost", 9000)
                // Map each incoming string to a Tuple4 by parsing the data
                .map(line -> {
                    String[] parts = line.split(",");
                    return new Tuple4<>(Long.parseLong(parts[0]), parts[1], parts[2], Double.parseDouble(parts[3]));
                })
                // Assign timestamp 'event.f0' to the event and out-of-orderness of 5 seconds for Late Events
                .assignTimestampsAndWatermarks(WatermarkStrategy
                        .<Tuple4<Long, String, String, Double>>forBoundedOutOfOrderness(Duration.ofSeconds(5))
                        .withTimestampAssigner((event, timestamp) -> event.f0));

        stockData
                // Group the stream based on the stock symbol (f1) for further processing
                .keyBy(event -> event.f1)
                .window(TumblingEventTimeWindows.of(Duration.ofSeconds(10))) // Tumbling window of 10 seconds
                .sum(3) // Sum the stock price (f3) for each window
                .print();

        env.execute("Event Time Windowing Example");
    }
}
```

In the above code, we set a tumbling event window of 10 seconds with a bounded lateness of 5 seconds. This means that events are aggregated for a total window of 15 seconds.

## Types of Watermark:

1.  **Monotonous Timestamps**:

-   **Strategy**: `WatermarkStrategy.forMonotonousTimestamps()`
-   **Use Case**: Events arrive in strict order.
-   **Watermark Generation**: Based on event timestamps, increasing monotonically.

**2\. Bounded Out-of-Orderness**:

-   **Strategy**: `WatermarkStrategy.forBoundedOutOfOrderness(Duration maxOutOfOrderness)`
-   **Use Case**: Events can arrive out of order but with a known maximum delay.
-   **Watermark Generation**: Allows for out-of-order events with a bounded lateness.

**3\. Custom Watermark Generator**:

-   **Strategy**: `WatermarkStrategy.forGenerator()`
-   **Use Case**: When predefined strategies do not fit, and custom logic is needed.
-   **Watermark Generation**: Custom logic for generating watermarks.

## Recomputing Windows for Late Events

Initially, Flink will emit results for the window as soon as it closes. However, if late data arrives, results may change. If events arrive after the watermark but within the allowed lateness, Flink will reprocess the window, update the result, and emit it. Since multiple outputs are emitted, we need to handle these results appropriately. In the Stock Price example specified in this blog, if we assume we are summing up the prices of each stock, then we can use Flink’s `ProcessWindowFunction` for fine-grained control.

**Java Example:**

```java
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.api.java.tuple.Tuple4;
import org.apache.flink.streaming.api.functions.windowing.ProcessWindowFunction;
import org.apache.flink.streaming.api.windowing.assigners.TumblingEventTimeWindows;
import org.apache.flink.streaming.api.windowing.windows.TimeWindow;
import org.apache.flink.util.Collector;

import java.time.Duration;

public class EventTimeExample {
    public static void main(String[] args) throws Exception {
        // Set up the StreamExecutionEnvironment, which serves as the starting point of the Flink program
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        DataStream<Tuple4<Long, String, String, Double>> stockData = env.socketTextStream("localhost", 9000)
                // Map each incoming string to a Tuple4 by parsing the data
                .map(line -> {
                    String[] parts = line.split(",");
                    return new Tuple4<>(Long.parseLong(parts[0]), parts[1], parts[2], Double.parseDouble(parts[3]));
                })
                // Assign timestamp 'event.f0' to the event and out-of-orderness of 5 seconds for Late Events
                .assignTimestampsAndWatermarks(WatermarkStrategy
                        .<Tuple4<Long, String, String, Double>>forBoundedOutOfOrderness(Duration.ofSeconds(5))
                        .withTimestampAssigner((event, timestamp) -> event.f0));

        stockData
                // Group the stream based on the stock symbol (f1) for further processing
                .keyBy(event -> event.f1)
                .window(TumblingEventTimeWindows.of(Duration.ofSeconds(10))) // Tumbling window of 10 seconds
                .process(new ProcessWindowFunction<Tuple4<Long, String, String, Double>, Double, String, TimeWindow>() { // Sum the stock prices in the window and late arriving events
                    @Override
                    public void process(String s, ProcessWindowFunction<Tuple4<Long, String, String, Double>, Double,
                            String, TimeWindow>.Context context, Iterable<Tuple4<Long, String, String, Double>> elements, Collector<Double> out) throws Exception {
                        double sum = 0;
                        for (Tuple4<Long, String, String, Double> in : elements) {
                            sum += in.f3;
                        }
                        out.collect(sum);
                    }
                })
                .print();

        env.execute("Event Time Windowing Example");
    }
}
```

In this example, the `ProcessWindowFunction` allows custom aggregation and handling of late events by processing all elements in the window.

## Wrapping Up

Event Time Windowing in Apache Flink ensures accuracy in time-sensitive applications by processing events based on their occurrence time. With custom Watermarks and handling for late events, Flink offers robust tools to manage out-of-order data efficiently.
