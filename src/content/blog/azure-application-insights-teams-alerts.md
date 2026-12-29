---
title: "Integrating Azure Application Insights Alerts with Microsoft Teams using Logic Apps"
description: "Route Application Insights alerts to a Microsoft Teams channel with Azure Logic Apps."
pubDate: "2021-05-14"
mediumUrl: "https://medium.com/@mohankumarsagadevan/integrating-azure-application-insights-alerts-with-microsoft-teams-using-logic-apps-7fe472cc0616"
tags: ["Azure","Automation"]
---

<figure>
<img src="../../images/medium/figure-90deeb495e8bd397cd5be252.png" alt="An Application Insights alert flows through an Azure Logic App, which formats and sends a message to Microsoft Teams." width="550" height="358" loading="lazy" decoding="async">
</figure>

## Introduction

Azure Logic Apps is a cloud service that helps you automate and orchestrate tasks, business processes, and workflows when you need to integrate apps, data, systems, and services across enterprises or organizations. In this blog post we will be seeing how to integrate Azure Application Insights alerts to Microsoft Teams so that we will be periodically notified of the alerts. This blog is written under the understanding that readers know what a webhook is and how to create a webhook for a channel in Microsoft Teams.

> **Update:** This 2021 walkthrough uses the original Teams connector. Microsoft [retired connector-based webhooks](https://devblogs.microsoft.com/microsoft365dev/retirement-of-office-365-connectors-within-microsoft-teams/) in May 2026. For a new setup, follow Microsoft’s [Teams Workflows webhook guide](https://support.microsoft.com/en-us/workflows/send-messages-in-teams-using-incoming-webhooks).

**Note:** * The webhook url created from Microsoft Teams should not be shared with any as they can spam the channel by posting unrelated messages.*

## Trigger Action in Logic App

Create a logic app resource in Azure under the Subscription and Resource-Group type as required. Once created you will be given a lot of starter templates to start with similar to the below image

<figure>
<img src="../../images/medium/figure-4ad4dc7ea6869bceb31e09a6.png" alt="Azure Logic Apps template gallery with Blank Logic App and HTTP Request–Response options." width="602" height="275" loading="lazy" decoding="async">
<figcaption>Starter templates in Azure Logic Apps</figcaption>
</figure>

Let’s start with a **Blank logic app** template. You will be shown a designer view. First we need to add an HTTP trigger action flow that should be triggred when an alert is received. It will look something like the below image

<figure>
<img src="../../images/medium/figure-19ad7cdcbd508c6e71c6ce0c.png" alt="Azure Logic Apps HTTP request trigger with a JSON schema containing data and alertContext." width="493" height="303" loading="lazy" decoding="async">
<figcaption>HTTP trigger Action logic block</figcaption>
</figure>

-   **HTTP POST URL** will be blank at the beginning and will be formed once the logic has been designed and saved
-   **Request Body JSON Schema** block is where the json format of the alert will be placed

**Note:** * For different Azure alerts there are certain general common schema that can be used. Refer* [***here***](https://docs.microsoft.com/en-us/azure/azure-monitor/alerts/alerts-common-schema) *for more details on common schema for Azure alerts.*

Since we are interested in Application Insight Alerts, we will provide the common schema of it at the body of **Request Body JSON Schema**

<figure>
<p><a href="https://gist.github.com/mohankumar27/dff082f40d73b96f5f5a6d5d78c71a50">View code on GitHub Gist</a></p>
<figcaption>Common Alert Schema for Application Insight Alerts in Azure</figcaption>
</figure>

## HTTP Action in Logic App

Click on New Step to add a HTTP action when an alert is received. This action uses the webhook url to post message in the respective Microsoft Teams channel.

<figure>
<img src="../../images/medium/figure-81f8b767ed279c89ae68bc0b.png" alt="Azure Logic Apps sends an HTTP POST with an application/json payload to a Teams webhook." width="511" height="391" loading="lazy" decoding="async">
<figcaption>HTTP Action in Logic App</figcaption>
</figure>

-   **Method** \-> POST method since it takes a message json body to post in Teams Channel
-   **URI** \-> Webhook url of respective Microsoft Teams Channel
-   **Headers** \-> adding Content-Type header field since we are going to provide message body in json format

Body of the action needs to be provided with json schema that will be decoded into appropriate message content with title and body in the Microsoft Teams channel. Refer [***here***](https://docs.microsoft.com/en-us/microsoftteams/platform/webhooks-and-connectors/how-to/connectors-using) for more details on Microsoft Teams message json schema. General json Schema for posting message in Microsoft Teams channel is given below

<figure>
<p><a href="https://gist.github.com/mohankumar27/cd447f9109807fe98cd2ce7dd6d4c852">View code on GitHub Gist</a></p>
<figcaption>Json schema for posting message in Microsoft Teams</figcaption>
</figure>

Above JSON Schema will have output like below on Microsoft Teams Channel

<figure>
<img src="../../images/medium/figure-59fd6a3459199dfdf66883cb.png" alt="A Teams alert card with a title, description, trigger time, severity, and monitoring service." width="588" height="207" loading="lazy" decoding="async">
<figcaption>Alert Message on Microsoft Teams Channel</figcaption>
</figure>

“*value*” field in Microsoft Teams json schema can be set from property values obtained from previous step. In the above Schema, “*alertRule*”, “*description*”, “*severity*”, “*firedDateTime*”, “*monitoringService*” are the values from Trigger Action that we are going to display in Teams channel when an alert is fired.

**Note:** * From the Teams JSON schema you can see that “markdown” property is set to true. This means that markdown tags can be added to* ***value*** *fields to beautify the message body*

Final Logic App design will look something similar to the below image

<figure>
<img src="../../images/medium/figure-1c965512929611f462d5c746.png" alt="The Logic App receives an HTTP request and posts a message to Microsoft Teams." width="887" height="198" loading="lazy" decoding="async">
<figcaption>Final Logic App Design</figcaption>
</figure>

Once the Logic App is saved, Logic app url can be obtained from ***Trigger action block***. This url can now be used in testing tools like Postman as an HTTP Post request and provide appropriate payload to get message in the Microsoft Teams channel. Finally created Logic App can be integrated with Action groups in Alerts that gets triggerd when an alert occurs which in turn triggers the logic app and posts message in Microsoft Teams channel. Make sure to enable ***Common Alert Schema*** while adding Logic Apps to Action groups inorder for the Trigger action json schema referred in this blog to be valid.

## Conclusion

Another interesting fact in Logic Apps is that it support Conditional rendering of requests. This means that between steps **Trigger action** and **HTTP Action** you can add a conditional field to check if any property is set or not and modify the webook message jsonschema as required. You can refer more about Logic App conditionals [***here***](https://docs.microsoft.com/en-us/azure/logic-apps/logic-apps-control-flow-conditional-statement).

Hopefully, this short article represented a good overview of integrating alerts into Teams channel. The knowledge gained from above can be extended to integrating Alerts with other Messaging platforms like Slack, Telegram, Discord, email etc..
