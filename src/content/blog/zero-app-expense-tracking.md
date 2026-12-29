---
title: "Zero-App Expense Tracking: Track UPI and Card Expenses in Google Sheets with Gmail and Apps Script"
description: "Turn Gmail payment alerts into a Google Sheets expense log with Apps Script."
pubDate: "2026-12-27"
mediumUrl: "https://medium.com/@mohankumarsagadevan/zero-app-expense-tracking-track-upi-and-card-expenses-in-google-sheets-with-gmail-and-apps-script-fd42af314a81"
tags: ["Automation","Google Sheets"]
---

<figure>
<img src="../../images/medium/figure-ee67e884c03a911ea976a8f4.png" alt="Bank or receipt emails reach Gmail, Apps Script parses them, and Google Sheets stores the transactions." width="1376" height="768" loading="lazy" decoding="async">
</figure>

Open your UPI app and count how many payments of ₹500 or less you made this week. Would you remember to log the ₹40 chai or the ₹120 auto ride by Sunday? From 1 January 2027, RBI rules let banks decide whether to send SMS alerts for electronic transactions of ₹500 or less. Banks still have to email you about those payments if you’ve registered your email address. [RBI directions](https://rbi.org.in/scripts/NotificationUser.aspx?Id=13543&Mode=0).

Let’s use Gmail and Apps Script to turn those emails into an expense log that updates automatically in Google Sheets, without installing another app.

## How the Pipeline Works

The entire workflow runs inside your own Google account:

<figure>
<img src="../../images/medium/figure-d21d2db7bb40fdaa3aecd253.png" alt="Bank alerts pass through a Gmail filter and Apps Script into Google Sheets. The script then updates the email labels." width="1376" height="768" loading="lazy" decoding="async">
</figure>

1.  **Bank sends alert email** → Lands in Gmail whenever you make a UPI, debit card, or credit card transaction.
2.  **Gmail Filter catches it** → Tags it with the label ***BankAlerts*** (and optionally skips the Inbox to keep things tidy).
3.  **Google Apps Script runs on a timer** → Reads only threads labeled ***BankAlerts***, extracts the amount, date, merchant and transaction type using regex.
4.  **Google Sheets records the row** → Appends a clean, deduplicated entry to your Expense Tracker sheet.
5.  **Label swaps automatically** → Apps Script removes label ***BankAlerts*** and assigns ***BankAlerts\_Processed*** label so it is never processed twice.

Once the tracker is running, each matching bank alert becomes a row in the `Expenses` tab, where you can filter transactions by month, bank, or category.

<figure>
<img src="../../images/medium/figure-08faba7647bab0136078da28.png" alt="" width="2172" height="724" loading="lazy" decoding="async">
<figcaption><code>Expenses</code> tab after importing sample UPI and card alerts. All transactions are fictional.</figcaption>
</figure>

## Step 1: Setting Up Gmail Filters & Labels

Create the `BankAlerts` label in Gmail. The Apps script creates `BankAlerts_Processed` automatically and assigns it to already processed alert emails to avoid duplicates.

Next, create a Gmail filter (or one filter per bank if you want stricter matching). Go to **Gmail Settings → Filters and Blocked Addresses → Create a new filter** and create a filter as per attached images. When saving the Gmail filter, choose Apply the label and select `BankAlerts`. That connects the filter to the script.

<figure>
<img src="../../images/medium/figure-9a10b904ae94c28779a75716.png" alt="Gmail filter criteria match bank alert senders and payment-related terms." width="1434" height="714" loading="lazy" decoding="async">
</figure>

<figure>
<img src="../../images/medium/figure-61ab25ebe5c67aa851b60329.png" alt="The Gmail filter applies the BankAlerts label to matching messages." width="1424" height="1092" loading="lazy" decoding="async">
<figcaption>Gmail Filter for bank transaction alerts</figcaption>
</figure>

> Note: In attached images i referred to emails of banks that i needed. You can add or replace with your own bank alert email.

## Step 2: **Set Up the Expenses Sheet**

Create a spreadsheet called **Expense Tracker** and rename its first tab `Expenses`. Leave the tab empty so Apps script can add the columns. Below are the columns it would be adding.

-   **Timestamp**: Alert email’s date and time
-   **Month**: Would be extracted from Timestamp to track monthly spending
-   **Year**: Would be extracted from Timestamp to track individual year spends
-   **Amount**: transaction amount in rupees
-   **Type**: Credit or Debit
-   **Payee**: From/To amount Credited/Debited
-   **Source**: Source Bank from which amount credited to or debited from
-   **Category**: Type of transaction made ie) Shopping, Food, Movie etc \[we would be categorizing this via App Scripts\]
-   **Note**: Redacted Card Info or UPI reference Id from bank alert email body
-   **MessageId**: Unique Gmail ID for deduplication
-   **Status**: Used to track if entry added in sheet automatically via App Scripts or manual user entry

<figure>
<img src="../../images/medium/figure-e42aff1574ce1ea3c72a3e14.png" alt="An expense tracker spreadsheet template with columns for transaction details." width="3210" height="618" loading="lazy" decoding="async">
</figure>

## Step 3: The Google Apps Script

In your Google Sheet, go to **Extensions → Apps Script**. Delete any starter code in Code.gs and paste the script below

<figure>
<p><a href="https://gist.github.com/mohankumar27/38c38afac579a9961d176b286417ce7c">View code on GitHub Gist</a></p>
</figure>

> Note: Script has been customized to my usecase to parse HDFC, AXIS and ICICI bank emails.

### What This Script Does

-   Fetches up to 100 gmail threads per run labeled ***BankAlerts***.
-   Checks Message ID against existing rows in MessageId column \[Column J\] so the script skips Gmail message IDs it has already imported.
-   Uses resilient regex patterns for common Indian bank alert formats (UPI, Debit Card, Credit Card).
-   Logs the row to `Expenses`, auto-assigns a category from Category Rules provided in ***inferCategory\_*** method in App Scripts, and moves the email thread to `BankAlerts_Processed` label.

## Step 4: Testing, Edge Cases & Security Tips

-   **Test safely first:** Add label `BankAlerts`to two or three recent bank alerts, including a small UPI payment. Run `parseBankAlertEmails` and check the amount, payee, and category in `Expense Tracker`sheet to see if data is parsed correctly and validate if alert email labels have changed from `BankAlerts` to `BankAlerts_Processsed`.
-   **Avoid OTP / promo noise:** Make sure your Gmail filter requires keywords like debited, credited, or spent so one-time passwords and credit card marketing emails are ignored.
-   **Why this is private by design:** The script executes solely inside your own Google account. This workflow uses Gmail, Apps Script, and Google Sheets in your Google account. Review the Gmail and Sheets permissions when you first run the script.

## Step 5: Scheduling Automatic Triggers

To make this completely hands-off:

1.  In the Apps Script editor, click the **Triggers** icon (clock symbol) on the left sidebar.
2.  Click **\+ Add Trigger** in the bottom right.
3.  Configure:

-   **Choose which function to run:** ***parseBankAlertEmails*** \[method name given to our App Scripts function \]
-   **Select event source:** Time-driven
-   **Select type of time based trigger:** Hour timer (or Minutes timer → Every 30 minutes)

4\. Click **Save** and grant Gmail + Sheets permissions to your own script. This step shows warning regarding providing permissions to Apps Script to read your Gmail and Sheets. Review the permissions and accept it.

<figure>
<img src="../../images/medium/figure-c07f22a81741a69cd89ce5e0.png" alt="The Apps Script trigger is set to run the email parsing function on a time-driven schedule." width="1368" height="1522" loading="lazy" decoding="async">
</figure>

## Optional Upgrades

Once the core pipeline is humming, you can extend it in minutes:

-   **Weekly spending digest:** Add a Sunday evening trigger that emails you a one-paragraph summary of total spend and top 3 categories. You can also review the sheet weekly to identify any mismatches and either correct it manually or update the Apps Script.
-   **Data Studio dashboard:** Connect your Google Sheet to Data Studio for interactive monthly trend charts.

## **Use Gemini to Adapt the Script**

If your bank’s transaction emails use a different format, give Gemini a sample with personal details removed. Ask it to adapt the Apps Script to extract the amount, whether it’s a debit or credit, and the merchant or recipient. Test the updated script on a few alerts before enabling the scheduled trigger.

## Conclusion

At the end of the month, open Google Sheets and see how much you spent on food, rides, and everything in between. Gmail and Apps Script handle the data entry, turning matching bank emails into categorized expenses as you use UPI and cards. Even when your bank skips the SMS for a ₹40 chai or a ₹120 auto ride, the email can still put that payment in your spending log.
