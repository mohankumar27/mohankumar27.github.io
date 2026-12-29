---
title: "Apache Flink Connectors: Bridging the Gap Between Streams"
description: "See how sources and sinks connect Flink jobs to external systems such as Kafka."
pubDate: "2025-01-05"
mediumUrl: "https://medium.com/@mohankumarsagadevan/apache-flink-connectors-bridging-the-gap-between-streams-9b203cfe3b7e"
tags: ["Java","Streaming"]
series: "apache-flink"
seriesOrder: 7
---

<figure>
<img src="../../images/medium/figure-8d1297800f2c3473becc7f73.png" alt="Flink CDC connects source systems to outputs for AI, analytics, databases, data lakes, and warehouses." width="1620" height="691" loading="lazy" decoding="async">
<figcaption>source: internet</figcaption>
</figure>

Connectors are essential components in Apache Flink, enabling seamless integration with various external systems for data ingestion and output. They act as bridges, allowing Flink applications to read data from diverse sources, process it, and write results to different destinations. Flink applications would be confined to processing data solely within the Flink ecosystem without connectors. In this blog, we’ll dive into the world of Flink connectors and explore their purpose.

## What Are Connectors in Apache Flink?

Connectors are components that allow Apache Flink to interact with external systems. They serve as a bridge to:

-   Ingesting real-time data from message queues like **Apache Kafka**
-   Reading batch data from filesystems such as **HDFS or Amazon S3**
-   Writing processed results to databases like **Cassandra**
-   Persisting data to filesystems for archiving or further analysis

Think of connectors as Flink’s translators, ensuring smooth communication between your Flink application and the outside world.

## Types of Connectors in Flink

### 1\. Source Connectors

These connectors fetch data from external systems and input it into your Flink application. some examples include:

-   Kafka Source

```java
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.api.common.serialization.SimpleStringSchema;
import org.apache.flink.connector.kafka.source.KafkaSource;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;

public class KafkaSourceExample ja{
    public static void main(String[] args) throws Exception {
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        KafkaSource<String> kafkaSource = KafkaSource.<String>builder()
                .setBootstrapServers("localhost:9092") // Kafka broker address
                .setTopics("stock.price.flink") // Kafka topic
                .setGroupId("flink-consumer-group") // Consumer group ID
                .setValueOnlyDeserializer(new SimpleStringSchema()) // Deserialization schema
                .build();

        DataStream<String> stockPrices = env.fromSource(
                kafkaSource,
                WatermarkStrategy.noWatermarks(),
                "Kafka Source");

        stockPrices.print();

        env.execute("Kafka Source Example");
    }
}
```

-   JDBC Source

```java
import org.apache.flink.api.common.typeinfo.TypeInformation;
import org.apache.flink.connector.jdbc.JdbcInputFormat;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.flink.types.Row;

public class JDBCSourceExample {
    public static void main(String[] args) throws Exception {
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        env.createInput(JdbcInputFormat.buildJdbcInputFormat()
                .setDrivername("com.mysql.cj.jdbc.Driver")
                .setDBUrl("jdbc:mysql://localhost:3306/flinkdb")
                .setUsername("root")
                .setPassword("password")
                .setQuery("SELECT id, name FROM users") // query to execute
                .setRowTypeInfo(TypeInformation.of(Row.class)) // Type information of the output
                .finish()).print();

        env.execute("JDBC Source Example");
    }
}
```

-   File Source

```java
import org.apache.flink.api.common.eventtime.WatermarkStrategy;
import org.apache.flink.api.common.typeinfo.TypeInformation;
import org.apache.flink.configuration.Configuration;
import org.apache.flink.connector.file.src.FileSource;
import org.apache.flink.connector.file.src.reader.SimpleStreamFormat;
import org.apache.flink.core.fs.FSDataInputStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

public class FileSourceExample {
    public static void main(String[] args) throws Exception {
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();
        
        FileSource<String> fileSource = FileSource.forRecordStreamFormat(
                new SimpleStreamFormat<String>() {
                    @Override
                    public Reader<String> createReader(Configuration config, FSDataInputStream stream) throws IOException {
                        return new Reader<String>() {
                            @Override
                            public String read() throws IOException {
                                return new String(stream.readAllBytes(), StandardCharsets.UTF_8); // read all bytes from the stream
                            }

                            @Override
                            public void close() throws IOException {
                                stream.close();
                            }
                        };
                    }

                    @Override
                    public TypeInformation<String> getProducedType() {
                        return TypeInformation.of(String.class); // return the type information of the produced records
                    }
                }).build();

        env.fromSource(fileSource, WatermarkStrategy.noWatermarks(), "File Source").print();
        env.execute("File Source Example");
    }
}
```

### 2\. Sink Connectors

These connectors write processed data from your Flink application to external systems. Examples include:

-   Kafka Sink

```java
import org.apache.flink.api.common.serialization.SimpleStringSchema;
import org.apache.flink.connector.kafka.sink.KafkaRecordSerializationSchema;
import org.apache.flink.connector.kafka.sink.KafkaSink;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;

public class KafkaSinkExample {
    public static void main(String[] args) throws Exception {
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        DataStream<String> data = env.fromData("Record1", "Record2", "Record3"); // create a stream of records to be sent to Kafka

        KafkaSink<String> kafkaSink = KafkaSink.<String>builder()
                .setBootstrapServers("localhost:9092") // specify the Kafka brokers to which you want to send the records
                .setRecordSerializer(KafkaRecordSerializationSchema.builder()
                        .setTopic("output-topic") // specify the topic to which you want to send the records
                        .setValueSerializationSchema(new SimpleStringSchema()) // specify the serialization schema for the records 
                        .build())
                .build();

        data.sinkTo(kafkaSink);

        env.execute("Kafka Sink Example");
    }
}
```

-   JDBC Sink

```java
import org.apache.flink.api.java.tuple.Tuple2;
import org.apache.flink.connector.jdbc.JdbcStatementBuilder;
import org.apache.flink.connector.jdbc.JdbcSink;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;

public class JDBCSinkExample {
    public static void main(String[] args) throws Exception {
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        DataStream<Tuple2<Integer, String>> data = env.fromData(
                Tuple2.of(1, "Alice"), Tuple2.of(2, "Bob"));

        data.addSink(JdbcSink.sink(
                "INSERT INTO users (id, name) VALUES (?, ?)",
                (JdbcStatementBuilder<Tuple2<Integer, String>>) (stmt, record) -> {
                    stmt.setInt(1, record.f0);
                    stmt.setString(2, record.f1);
                },
                JdbcExecutionOptions.builder().withBatchSize(1).build(), // execute query when max batch size is reached
                new JdbcConnectionOptions.JdbcConnectionOptionsBuilder()
                        .withUrl("jdbc:mysql://localhost:3306/flinkdb") // JDBC URL
                        .withDriverName("com.mysql.cj.jdbc.Driver") // JDBC driver
                        .withUsername("root")
                        .withPassword("password")
                        .build()));

        env.execute("JDBC Sink Example");
    }
}
```

-   File Sink

```java
import org.apache.flink.api.common.serialization.SimpleStringEncoder;
import org.apache.flink.configuration.MemorySize;
import org.apache.flink.connector.file.sink.FileSink;
import org.apache.flink.core.fs.Path;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;
import org.apache.flink.streaming.api.functions.sink.filesystem.rollingpolicies.DefaultRollingPolicy;

import java.time.Duration;

public class FileSinkExample {
    public static void main(String[] args) throws Exception {
        StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        DataStream<String> data = env.fromData("Record1", "Record2", "Record3");

        FileSink<String> fileSink = FileSink
                .forRowFormat(new Path("/tmp/output"), new SimpleStringEncoder<String>("UTF-8")) // set up the output path
                .withRollingPolicy(
                    DefaultRollingPolicy.builder()
                            .withRolloverInterval(Duration.ofMinutes(15)) // rollover file every 15 minutes
                            .withInactivityInterval(Duration.ofMinutes(5)) // close file if no new records are written within 5 minutes
                            .withMaxPartSize(MemorySize.ofMebiBytes(1024)) // set max file size to 1024 MB
                            .build())
                .build();

        data.sinkTo(fileSink);

        env.execute("File Sink Example");
    }
}
```

## Custom Connectors in Flink

Sometimes, the standard connectors aren’t enough to meet your needs. That’s where custom connectors come in. You can implement your connector by extending the appropriate Flink interfaces, such as:

### Custom Source Connector

The following custom source fetches data from a REST API at regular intervals.

```java
import org.apache.flink.streaming.api.functions.source.SourceFunction;

import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Scanner;

public class CustomAPISource implements SourceFunction<String> {
      private volatile boolean isRunning = true;

      @Override
      public void run(SourceContext<String> ctx) throws Exception {
          while (isRunning) {
              URL url = new URL("https://api.example.com/data"); // Replace with your API URL
              HttpURLConnection conn = (HttpURLConnection) url.openConnection();
              conn.setRequestMethod("GET");

              try (Scanner scanner = new Scanner(conn.getInputStream())) {
                  while (scanner.hasNextLine()) {
                      ctx.collect(scanner.nextLine());
                  }
              }

              Thread.sleep(5000); // Fetch data every 5 seconds
          }
      }

      @Override
      public void cancel() {
          isRunning = false;
      }
}
```

### Custom Sink Connector

The following custom sink writes data to a file.

```java
import org.apache.flink.api.connector.sink2.Sink;
import org.apache.flink.api.connector.sink2.SinkWriter;
import org.apache.flink.api.connector.sink2.WriterInitContext;

import java.io.BufferedWriter;
import java.io.FileWriter;
import java.io.IOException;

private static class CustomFileSink implements Sink<String> {
      private final String filePath;

      public CustomFileSink(String filePath) {
          this.filePath = filePath;
      }

      @Override
      public SinkWriter<String> createWriter(InitContext context) throws IOException {
          return null;
      }

      @Override
      public SinkWriter<String> createWriter(WriterInitContext context) throws IOException {
          // Create a BufferedWriter to write to the file
          BufferedWriter writer = new BufferedWriter(new FileWriter(filePath));
          return new SinkWriter<String>() {
              @Override
              public void close() throws Exception {
                  writer.close();
              }

              @Override
              public void write(String element, Context context) throws IOException, InterruptedException {
                  writer.write(element);
                  writer.newLine();
              }

              @Override
              public void flush(boolean endOfInput) throws IOException, InterruptedException {
                  writer.flush();
              }
          };
      }
}
```

## Fault Tolerance Guarantees of External Sources and Sinks with Flink

Apache Flink provides robust fault-tolerance mechanisms to ensure data consistency and reliability when interacting with external systems through connectors. The guarantees depend on how the connectors integrate with Flink’s checkpointing mechanism:

### Fault Tolerance with Sources

-   **Exactly-Once Semantics:** Sources like Kafka integrate seamlessly with Flink’s checkpointing to ensure that each record is processed exactly once, even if it fails.
-   **At-Least-Once Semantics:** For sources that don’t fully support checkpointing, Flink guarantees that no records are lost but may process some records more than once

**Example: Kafka Source Exactly-Once Configuration**

```java
KafkaSource<String> kafkaSource = KafkaSource.<String>builder()
        .setBootstrapServers("localhost:9092")
        .setTopics("exactly-once-topic")
        .setGroupId("exactly-once-group")
        .setValueOnlyDeserializer(new SimpleStringSchema())
        .setProperty("enable.auto.commit", "false") // This is important for exactly-once semantics
        .build();
```

### Fault Tolerance with Sinks

-   **Transactional Sinks:** Sinks like Kafka and JDBC can leverage transactions to ensure exactly-once delivery. Flink ensures that the sink commits only after a successful checkpoint.
-   **Non-Transactional Sinks:** Some sinks like simple file systems support at-least-once semantics, where data may be duplicated but never lost.

**Example: Kafka Sink with Exactly-Once Delivery**

```java
KafkaSink<String> kafkaSink = KafkaSink.<String>builder()
                .setBootstrapServers("localhost:9092")
                .setDeliveryGuarantee(DeliveryGuarantee.EXACTLY_ONCE)
                .setRecordSerializer(KafkaRecordSerializationSchema.builder()
                        .setTopic("output-topic")
                        .setValueSerializationSchema(new SimpleStringSchema())
                        .build())
                .build();
```

## **WrappingUp**

Connectors are the backbone of real-world Flink applications, enabling data flow between Flink and external systems. They are crucial for data ingestion, output, and achieving desired consistency guarantees. Understanding the types of connectors and how to implement custom ones empowers Flink developers to tackle diverse data processing challenges.
