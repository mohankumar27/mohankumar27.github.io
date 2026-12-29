---
title: "Exploring Apache Flink’s DataStreams API"
description: "Build a small Java job that counts input from a socket in five-second windows."
pubDate: "2024-12-22"
mediumUrl: "https://medium.com/@mohankumarsagadevan/exploring-apache-flinks-datastreams-api-af0750944161"
tags: ["Java","Streaming"]
series: "apache-flink"
seriesOrder: 3
---

<figure>
<img src="../../images/medium/figure-13291dcb112ae48416716d96.jpg" alt="" width="600" height="443" loading="lazy" decoding="async">
</figure>

Welcome back to the next step in our journey with Apache Flink! In our [previous](../apache-flink-java-setup/) blog post, we started with installing Flink locally and running a Simple Flink program in Flink runtime. In this blog, we’ll delve into the heart of Flink’s capabilities: the **DataStreams API**. Whether you’re building real-time analytics or complex event-driven applications, the DataStreams API offers the tools to bring your ideas to life. Let’s understand what it’s all about and how it addresses real-world problems, with a beginner-friendly example to illustrate its power.

> **Note:** As suggested in my previous blog post, It's not always necessary to run the program in Flink runtime. For developemnt, it can be directly executed in your favorite IDE and output can be observed in the console.

## What is the DataStreams API?

The DataStreams API is Flink’s interface for processing unbounded data streams in real-time. Unlike batch processing, where the entire dataset is available beforehand, streaming applications operate on continuous, potentially infinite data sources. Flink’s DataStreams API empowers developers to:

-   Process data in real time with minimal latency.
-   Transform, filter, and aggregate streams of data.
-   Handle out-of-order events and late arrivals with event-time semantics.
-   Partition and scale workloads for high performance and fault tolerance.

### Real-World Problems Solved by DataStreams

Imagine a retail company analyzing customer interactions on its e-commerce site. Using Flink’s DataStreams API, the company can:

-   Aggregate sales metrics instantly.
-   Recommend products to customers based on their search history.
-   Monitor site performance and detect anomalies dynamically.

Similarly, financial institutions can leverage DataStreams for fraud detection, while IoT systems can process sensor data to trigger immediate actions.

## Key Concepts of DataStreams

To work effectively with the DataStreams API, you need to understand these foundational concepts:

1.  **Source:** The starting point of your stream. This could be a Kafka topic, a file, or even a socket.
2.  **Transformations:** Operations applied to the stream, such as filtering, mapping, aggregating, etc.
3.  **Sink:** The endpoint of your stream, where processed data is written (e.g., databases, files, or the console).
4.  **Windows:** Define logical boundaries for aggregating data, such as a time window or a count window.

## Example: Counting Names from a Socket Stream

Let’s jump into a hands-on example. We’ll create a simple Flink application that reads a stream of string names from a socket, counts the number of occurrences of each name within a 5-second window, and outputs the results to the console.

### Step 1: Writing the Flink Job

```java
package com.example.flinkdemo;

import org.apache.flink.api.common.functions.MapFunction;
import org.apache.flink.api.java.tuple.Tuple2;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.flink.streaming.api.windowing.assigners.TumblingProcessingTimeWindows;

import java.time.Duration;

public class NameCount {
    public static void main(String[] args) throws Exception {
        // Set up the execution environment
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        // Define the source: Read text from a socket
        DataStream<String> text = env.socketTextStream("localhost", 9999);

        // Transform the data: Output each name with a count of 1
        DataStream<Tuple2<String, Integer>> counts = text
                .map(new MapFunction<String, Tuple2<String, Integer>>() {
                    @Override
                    public Tuple2<String, Integer> map(String value) {
                        return new Tuple2<>(value, 1); 
                    }
                })
                .keyBy(value -> value.f0)// Groupby the first field [name] of the tuple
                .window(TumblingProcessingTimeWindows.of(Duration.ofSeconds(5))) // Window of 5 seconds
                .sum(1); // Sum the second field [count] of the tuple

        // Define the sink: Print results to the console
        counts.print();

        // Execute the Flink job
        env.execute("Name Count");
    }
}
```

### Understanding the Code

1.  **Source:** We used `socketTextStream` to ingest data from a socket.
2.  **Transformation:** The `Map` function reads incoming lines and emits tuples of (name, 1).
3.  **Keying and Windowing:** The `keyBy` operation groups the stream by the name (word), and the `window` operation aggregates counts within 5-second intervals.
4.  **Sink:** The processed stream is printed to the console using `print()`.

> **Note:** I am using anonymous class implementation instead of lambda expressions because of limitations in the Flink runtime in interpreting the type arguments, as specified in the Flink documentation [here](https://nightlies.apache.org/flink/flink-docs-master/docs/dev/datastream/java_lambdas/). You can follow any way around the lamba interpretation issue in Flink as defined in the documentation.

### Step 2: Setting Up the Environment

Open a Ubuntu terminal and start a socket server using:

```shell
nc -l 9999
```

### Step 3: Running the Application

Run the `NameCount` class in the IDE and start entering names in the terminal. An example is shown below

<figure>
<img src="../../images/medium/figure-ecdbd575b7bd2fb279237326.gif" alt="" width="400" height="222" loading="lazy" decoding="async">
<figcaption>Streaming names as input to socket</figcaption>
</figure>

All your data entered within the 5-second window is grouped, and aggregated and output is printed to the console.

<figure>
<img src="../../images/medium/figure-c4dcdc962046cac5a7aa9741.png" alt="Console output shows names and their counts after the five-second Flink window closes." width="820" height="319" loading="lazy" decoding="async">
<figcaption>5-second window output</figcaption>
</figure>

## Wrapping Up

The DataStreams API is at the core of Apache Flink’s streaming capabilities, enabling powerful, real-time data processing. With concepts like keying, windowing, and transformations, you can build scalable and responsive applications.

In the [next](../apache-flink-windowing/) post, we’ll explore advanced stream processing concepts such as Windowing, watermarks, etc. Stay tuned!
