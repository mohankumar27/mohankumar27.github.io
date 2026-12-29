---
title: "State Management in Apache Flink"
description: "Explore how state and checkpoints let streaming jobs remember and recover their work."
pubDate: "2024-12-31"
mediumUrl: "https://medium.com/@mohankumarsagadevan/state-management-in-apache-flink-0a99c5f8256b"
tags: ["Java","Streaming"]
series: "apache-flink"
seriesOrder: 6
---

State management is crucial for maintaining context and enabling complex computations in stream processing. Unlike batch processing, where data is entirely processed, stream processing deals with continuous, potentially infinite data streams. Applications need to remember past events to derive meaningful insights and perform actions based on patterns and aggregations over time. That’s where state management comes in.

Apache Flink stands out for its sophisticated state management capabilities, offering a robust and scalable solution for handling application state. In this blog, we’ll explore state management in Flink, checkpointing, and the types of states available, along with Java examples.

## What Is State Management?

In the context of stream processing, State refers to the information an application stores to remember past events. This can include aggregations, windowed data, checkpoints, or any other data required to maintain the context of the processing. By maintaining state, Flink can:

-   Remember information across events in a stream.
-   Handle failure recovery without data loss.
-   Provide exact-once processing semantics.

## Checkpointing in Flink

Checkpointing is a mechanism in Flink that periodically takes snapshots of an application’s state and saves it to the state backend. It ensures fault tolerance and exactly-once processing semantics, allowing applications to recover seamlessly from failures without data loss.

### How Checkpointing Works

1.  **Barrier Snapshot:** Checkpoints are based on a mechanism called barrier snapshots, which is a variation of the [Chandy-Lamport algorithm](https://en.wikipedia.org/wiki/Chandy%E2%80%93Lamport_algorithm) for distributed snapshots. This algorithm enables the system to create consistent snapshots of the application state without pausing the entire application. Here’s how barrier snapshots work in Flink:

-   ***Checkpoint Barriers***: Flink injects special records called checkpoint barriers into the regular stream of records. Similar to watermarks, these barriers are emitted by source operators and flow through the data stream, ensuring they are not overtaken by other records. Each barrier carries a unique checkpoint ID.
-   ***Barrier Alignment***: When a task receives a barrier for a new checkpoint, it waits for barriers from all its input partitions for that checkpoint. This process is called barrier alignment. While waiting, it continues processing records from partitions that have not yet sent a barrier. Records from partitions that have already forwarded a barrier are buffered until alignment is complete.
-   ***Checkpoint Initiation***: Once a task receives barriers from all its input partitions, it initiates a checkpoint at the state backend and broadcasts the barrier to all its downstream tasks.
-   ***State Snapshotting***: Each task takes a snapshot of its state after receiving barriers from all its inputs and before processing the buffered records. This snapshot is asynchronously copied to durable storage, typically a distributed file system.
-   ***Checkpoint Completion***: The checkpoint is considered complete when the JobManager receives acknowledgments from all tasks that they have successfully persisted in their state snapshots.

<figure>
<img src="../../images/medium/figure-b7eb659bcc01161e06f22f7e.png" alt="Checkpoint barriers divide a data stream into records belonging to successive checkpoints." width="553" height="200" loading="lazy" decoding="async">
<figcaption>source: internet</figcaption>
</figure>

**2\. Snapshot Storage**: Flink supports multiple backends to store checkpoints, such as:

-   ***MemoryStateBackend***: Stores snapshots in memory (suitable for local testing).
-   ***FsStateBackend***: Stores snapshots in a filesystem (e.g., HDFS or S3).
-   ***RocksDBStateBackend:*** Uses RocksDB for efficient, large-scale state storage.

3\. **Synchronous vs. Asynchronous Snapshots:**

-   **Synchronous:** The job pauses briefly to take the snapshot. This ensures consistency but may introduce latency as no data is processed during the snapshotting phase.
-   **Asynchronous:** Snapshots are taken in the background, allowing data to continue flowing. While this minimizes latency, it may require additional resources to maintain performance and consistency.

### Incremental Snapshots

Flink’s RocksDB backend supports incremental snapshots, which store only the changes since the last checkpoint, rather than the entire state. This reduces storage overhead and speeds up checkpointing.

### Java Code to Enable Checkpointing

```java
public class CheckpointingExample {
    public static void main(String[] args) throws Exception {
        // Initialize the Configuration object
        Configuration config = new Configuration();

        // Set the checkpoint storage to HDFS
        config.set(CheckpointingOptions.CHECKPOINT_STORAGE, "filesystem"); // Checkpoint storage type 'filesystem' or 'jobmanager'
        config.set(CheckpointingOptions.CHECKPOINTS_DIRECTORY, "hdfs://namenode:8020/flink-checkpoints"); // Checkpoint storage directory

        // Set the state backend to HashMapStateBackend (works well with filesystem storage)
        config.set(StateBackendOptions.STATE_BACKEND, "hashmap");

        // set incremental checkpointing
        config.set(CheckpointingOptions.INCREMENTAL_CHECKPOINTS, true);

        // Set up the StreamExecutionEnvironment
        final StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment(config);

        // start a checkpoint every 5000 ms
        env.enableCheckpointing(5000); // intervals at which flink injects a checkpoint barrier into the stream

        // set minimum pause between checkpoints to 500 ms
        env.getCheckpointConfig().setMinPauseBetweenCheckpoints(500); // minimum pause between checkpoints

        // checkpoints have to complete within one minute, or are discarded
        env.getCheckpointConfig().setCheckpointTimeout(60000); // maximum time that a checkpoint may take to complete

        // set mode to exactly-once
        env.getCheckpointConfig().setCheckpointingConsistencyMode(CheckpointingMode.EXACTLY_ONCE); // guarantees that each record will be processed exactly once
                                                                                                    // vs at least once which processes some records more than once

        // allow only one checkpoint to be in progress at the same time
        env.getCheckpointConfig().setMaxConcurrentCheckpoints(1); // maximum number of concurrent checkpoints

        // enable externalized checkpoints which are retained after job cancellation
        env.getCheckpointConfig().setExternalizedCheckpointRetention(ExternalizedCheckpointRetention.RETAIN_ON_CANCELLATION); // Retain externalized checkpoints after job cancellation
                                                                                                                            // vs DELETE_ON_CANCELLATION which deletes externalized checkpoints after job cancellation
                                                                                                                            // vs NO_EXTERNALIZED_CHECKPOINTS which does not externalize checkpoints
}
```

> **Note:** From Flink 1.20 version, Asynchronous snapshotting is made the default

## State Access and Management

### 1\. Keyed State

Keyed state is associated with keys in a stream. Each key has its own state, which allows for partitioned and efficient state management. Accessed through interfaces like ***ValueState***, ***ListState***, ***ReducingState***, and ***AggregatingState*** enabling efficient partitioning and parallel processing based on keys

-   **ValueState:** Stores a single value for each key. **Example:** Counting user clicks:

```java
import org.apache.flink.api.common.state.ValueState;
import org.apache.flink.api.common.state.ValueStateDescriptor;
import org.apache.flink.streaming.api.functions.KeyedProcessFunction;
import org.apache.flink.util.Collector;

public class ValueStateExample extends KeyedProcessFunction<String, String, String> {
    private transient ValueState<Integer> clickCount;

    @Override
    public void open(org.apache.flink.configuration.Configuration parameters) {
        ListStateDescriptor<String> descriptor = new ListStateDescriptor<>("sessionEvents", String.class); //  register a state object with Flink's runtime
        clickCount = getRuntimeContext().getState(descriptor);
    }

    @Override
    public void processElement(String value, Context ctx, Collector<String> out) throws Exception {
        Integer count = clickCount.value(); // Get current count state
        if (count == null) {
            count = 0; // Initialize state
        }
        count++;
        clickCount.update(count); // Update state
        out.collect("User: " + ctx.getCurrentKey() + ", Clicks: " + count);
    }
}
```

-   **ListState:** Maintains a list of values for each key. **Example:** Tracking events per session:

```java
import org.apache.flink.api.common.state.ListState;
import org.apache.flink.api.common.state.ListStateDescriptor;
import org.apache.flink.streaming.api.functions.KeyedProcessFunction;
import org.apache.flink.util.Collector;

public class ListStateExample extends KeyedProcessFunction<String, String, String> {
    private transient ListState<String> sessionEvents;

    @Override
    public void open(org.apache.flink.configuration.Configuration parameters) {
        ListStateDescriptor<String> descriptor = new ListStateDescriptor<>("sessionEvents", String.class);
        sessionEvents = getRuntimeContext().getListState(descriptor);
    }

    @Override
    public void processElement(String value, Context ctx, Collector<String> out) throws Exception {
        sessionEvents.add(value); // Add value to state
        StringBuilder events = new StringBuilder("Session events: ");
        for (String event : sessionEvents.get()) {
            events.append(event).append(", ");
        }
        out.collect(events.toString());
    }
}
```

-   **ReducingState:** Aggregates values using a reduce function. **Example:** Counting total ad clicks

```java
import org.apache.flink.api.common.state.ReducingState;
import org.apache.flink.api.common.state.ReducingStateDescriptor;
import org.apache.flink.streaming.api.functions.KeyedProcessFunction;
import org.apache.flink.util.Collector;

public class ReducingStateExample extends KeyedProcessFunction<String, Integer, String> {
    private transient ReducingState<Integer> totalClicks;

    @Override
    public void open(org.apache.flink.configuration.Configuration parameters) {
        ReducingStateDescriptor<Integer> descriptor = new ReducingStateDescriptor<>("totalClicks", Integer::sum, Integer.class); // 2nd argument is the reducer function
        totalClicks = getRuntimeContext().getReducingState(descriptor);
    }

    @Override
    public void processElement(Integer value, Context ctx, Collector<String> out) throws Exception {
        totalClicks.add(value);
        out.collect("Ad ID: " + ctx.getCurrentKey() + ", Total Clicks: " + totalClicks.get());
    }
}
```

-   **AggregatingState:** Similar to ReducingState but allows custom aggregation logic and return type. **Example:** Computing average temperature

```java
import org.apache.flink.api.common.state.AggregatingState;
import org.apache.flink.api.common.state.AggregatingStateDescriptor;
import org.apache.flink.streaming.api.functions.KeyedProcessFunction;
import org.apache.flink.util.Collector;

public class AggregatingStateExample extends KeyedProcessFunction<String, Double, String> {
    private transient AggregatingState<Double, Double> avgTemperature;

    @Override
    public void open(org.apache.flink.configuration.Configuration parameters) {
        AggregatingStateDescriptor<Double, Tuple2<Double, Integer>, Double> descriptor =
            new AggregatingStateDescriptor<>(
                    "avgTemperature",
                    new AggregateFunction<Double, Tuple2<Double, Integer>, Double>() {
                        @Override
                        public Tuple2<Double, Integer> createAccumulator() {
                            return Tuple2.of(0.0, 0); // Initialize the accumulator
                        }

                        @Override
                        public Tuple2<Double, Integer> add(Double value, Tuple2<Double, Integer> accumulator) {
                            return Tuple2.of(accumulator.f0 + value, accumulator.f1 + 1); // Add the new value to the accumulator
                        }

                        @Override
                        public Double getResult(Tuple2<Double, Integer> accumulator) {
                            return accumulator.f0 / accumulator.f1; // Calculate the result
                        }

                        @Override
                        public Tuple2<Double, Integer> merge(Tuple2<Double, Integer> a, Tuple2<Double, Integer> b) {
                            return Tuple2.of(a.f0 + b.f0, a.f1 + b.f1); // Merge two accumulators
                        }
                    },
                    Types.TUPLE(Types.DOUBLE, Types.INT)); // custom return type
        avgTemperature = getRuntimeContext().getAggregatingState(descriptor);
    }

    @Override
    public void processElement(Double value, Context ctx, Collector<String> out) throws Exception {
        avgTemperature.add(value);
        out.collect("Sensor ID: " + ctx.getCurrentKey() + ", Avg Temp: " + avgTemperature.get());
    }
}
```

### 2\. Operator State

It is a type of state that is scoped to a specific operator task. This means that all records processed by the same parallel task instance have access to the same state. The operator state cannot be accessed by another task of the same or a different operator. Operator state can be accessed and managed using various interfaces provided by Flink, such as ***ListCheckpointed***, ***BroadcastState***, and ***CheckpointedFunction***

### 3\. Queryable State

Queryable state allows external applications to query Flink’s state in real time. For example, this can be used in monitoring dashboards to fetch real-time metrics such as the current count of clicks or the latest state of aggregation, enabling dynamic insights and actions. External applications use a client API (`QueryableStateClient`) to access this state.

## Wrapping Up

State management in Flink is essential for building fault-tolerant and scalable stream processing applications. From checkpointing to various state types, Flink provides a robust framework for managing state efficiently. Understanding the different types of state, state backends, and checkpointing mechanisms is crucial for designing efficient and reliable Flink applications.
