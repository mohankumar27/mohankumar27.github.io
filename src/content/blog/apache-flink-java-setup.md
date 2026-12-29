---
title: "Setting Up Apache Flink for Java Development"
description: "Install Flink locally and run a simple Java streaming job."
pubDate: "2024-12-20"
mediumUrl: "https://medium.com/@mohankumarsagadevan/how-to-set-up-apache-flink-for-java-development-e8bfcb9855a6"
tags: ["Java","Streaming"]
series: "apache-flink"
seriesOrder: 2
---

In my [previous](../apache-flink-getting-started/) blog post, I explained Apache Flink and its use cases. In this post, I’ll guide you through installing Apache Flink on a Windows 11 system using WSL2, downloading the necessary Flink JAR files, and creating a Spring Boot project to run a simple Flink job. Let’s dive in!

> **Note**: For Mac and Linux, Flink installation is straightforward. For older versions of Windows where WSL2 is not supported, You can use Virtual Box to setup any Linux distribution and then install Flink on it.

## Step 1: Setting Up WSL2 on Windows 11

Windows Subsystem for Linux (WSL2) is a great way to run Linux distributions on Windows. Follow these steps to set it up:

1.  **Enable WSL2 on Windows 11**: Open PowerShell as Administrator and run:

```shell
wsl --install
```

This installs the default Ubuntu distribution. Reboot if prompted.

2\. **Update WSL2 (Optional):** If you’re using an older version of WSL, update it with:

```shell
wsl --update
```

3\. **Check Installation:** Run the following command to verify WSL is installed and defaulted to version 2:

```shell
wsl --list --verbose

// output
NAME              STATE           VERSION
Ubuntu            Running         2
```

**4\. Launch Ubuntu:** Open Ubuntu from the Start menu which opens up a terminal and set up your username and password.

## Step 2: Installing Apache Flink

Now that WSL2 is ready, let’s install Apache Flink:

1.  **Update and Install Dependencies:**

```shell
sudo apt update && sudo apt upgrade -y
```

2\. **Install java 11:**

```shell
sudo apt install openjdk-11-jdk curl -y
```

3\. **Download Flink 1.20 \[latest stable version\]:** Use the following `curl` command to download the Apache Flink tarball:

```shell
curl -O https://downloads.apache.org/flink/flink-1.20.0/flink-1.20.0-bin-scala_2.12.tgz
```

4\. **Extract the Archive:**

```shell
tar -xvzf flink-1.20.0-bin-scala_2.12.tgz
cd flink-1.20.0
```

5\. **Start the Flink Cluster:** Launch Flink’s JobManager and TaskManager:

```bash
./bin/start-cluster.sh
```

Access the Flink Web Dashboard at http://localhost:8081. You would see a webpage like below

<figure>
<img src="../../images/medium/figure-fac7a03245ac0051130f6f18.png" alt="The Flink dashboard overview after startup, showing available task slots and no submitted jobs." width="1915" height="897" loading="lazy" decoding="async">
</figure>

> **Note**: If the dashboard is not up, then one of the issues that I faced and its resolution can be found in this [link](https://stackoverflow.com/questions/70736171/cannot-access-flink-dashboard-localhost8081-on-windows).

## Step 3: Create a Spring Boot Project with a Flink Job

Let’s create a Spring Boot application to write and execute a simple Flink job.

1.  **Set Up the Spring Boot Project:**

-   Visit [Spring Initializr](https://start.spring.io/) and generate a project with the following settings:
-   **Project:** Gradle
-   **Dependencies:** Spring Web (we’ll add Flink dependencies manually)

Extract the project and open it in your favorite IDE.

**2\. Add Apache Flink Dependencies:** Update your `build.gradle` with the following:

```groovy
dependencies {
    implementation 'org.apache.flink:flink-streaming-java_2.12:1.20.0' // Provides Flink's core streaming API
    implementation 'org.apache.flink:flink-clients_2.12:1.20.0' // Allows interaction with Flink clusters programmatically
}
```

3\. **Write a Simple Flink Job:** Create a new class `SimpleFlinkJob.java`:

```java
package com.example.flinkdemo;

import org.apache.flink.api.common.functions.MapFunction;
import org.apache.flink.streaming.api.datastream.DataStream;
import org.apache.flink.streaming.api.environment.StreamExecutionEnvironment;

public class SimpleFlinkJob {
    public static void main(String[] args) throws Exception {
        // Set up Flink execution environment
        final StreamExecutionEnvironment env = StreamExecutionEnvironment.getExecutionEnvironment();

        // Create a simple DataStream
        DataStream<String> text = env.fromData("Apache", "Flink", "Windows");

        // Transform the data
        DataStream<String> result = text.map((MapFunction<String, String>) value -> "Hello, " + value);

        // Print the results
        result.print();

        // Execute the Flink job
        env.execute("Simple Flink Job");
    }
}
```

This program sets up a Flink streaming job to demonstrate its basic functionality. It starts by creating an execution environment for running the Flink Job. A data source is defined using`fromData`, producing a stream of strings ("Apache", "Flink", "Windows"). This `DataStream` represents the source of the data that the Flink Job will process. The `map` function transforms each string by prepending "Hello," to it. The transformed results are then printed to the console. Finally, the job is executed with a unique name, "Simple Flink Job".

4\. **Build the Application:** Run the following Gradle command to build the JAR file:

```bash
./gradlew build
```

5\. **Copy the Jar File into Ubuntu:** Run the below command in your Ubuntu terminal to copy the jar file generated in your `bulid/libs` folder into the Ubuntu distribution in Windows

```bash
cp /mnt/{absolute-path-to-your-jar-file} /home/{folder-where-you-need-to-copy}
```

6\. **Run the Job on Flink:**

```bash
{path-to-your-extracted-filnk-archive}/bin/flink run -c com.example.flinkdemo.SimpleFlinkJob /path/to/your-jar-file.jar
```

Once the Job is submitted, you can see the job being executed in the Dashboard. Look for details like the job’s status (e.g., RUNNING or FINISHED), task metrics, and execution timeline to confirm that the job is running correctly.

<figure>
<img src="../../images/medium/figure-4c82b3b28c55f21e5408c6be.png" alt="" width="1919" height="456" loading="lazy" decoding="async">
<figcaption>Completed Job Status</figcaption>
</figure>

You can see the output of the executed Job if you Navigate into`Task Managers > localhost:{unique-id} > Stdout`

<figure>
<img src="../../images/medium/figure-088cd9422b5706ce6be018f2.png" alt="Flink dashboard showing an operator and subtasks for the completed SimpleFlinkJob." width="1916" height="583" loading="lazy" decoding="async">
<figcaption>Output of SimpleFlinkJob</figcaption>
</figure>

## Wrapping Up

Congratulations! You’ve successfully set up Apache Flink on your Windows machine, created a simple Spring Boot project with Gradle, and executed your first Flink job. In my [next](../apache-flink-datastreams/) post, I will explore the **DataStreams API** of Flink and stream processing concepts in depth. Stay tuned!
