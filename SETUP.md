# Leadrat Client Onboarding & Training — setup (about 5 minutes)

You get one open link that any client can book from, with no login.
All results go into a Google Sheet that only you, and anyone you share it with, can open.

## 1. Create the Sheet and the script
1. Go to sheets.new and name the Sheet **Leadrat Training Bookings**.
2. In the Sheet, open **Extensions › Apps Script**.
3. Delete everything in `Code.gs` and paste in the contents of **apps-script/Code.gs** from this repo.
4. Click **+ › HTML** next to *Files* and name the new file `Index` (exactly that, without .html). Delete its contents and paste in all of **apps-script/Index.html**.
5. Click **Save** (the disk icon).

## 2. Run setup once
1. In the function dropdown at the top, choose **setup**, then click **Run**.
2. Approve the permissions Google asks for. These are your own account's access to this Sheet.
3. Four tabs are created (Sessions, Bookings, Certificates, Settings), along with 45 days of starter sessions.

## 3. Set your trainer password
1. In Apps Script, open **Project Settings** (the gear icon) › **Script properties**.
2. Edit `ADMIN_PASSWORD`, replace `change-this-password` with your own password, then save.

## 4. Publish the link
1. Click **Deploy › New deployment**, click the gear icon and choose **Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**.
3. Click **Deploy** and copy the **Web app URL**.
   * Clients use this URL. It's your open booking link.
   * Trainers use the same URL with `?admin=1` added at the end. Signing in with the password shows the **Trainer admin** button.
4. Open the admin link and paste your Leadrat Academy URL into **Academy certification link**.

If you edit the code later, use **Deploy › Manage deployments › Edit › New version** so the same link stays live.

## Good to know
* **Who sees what.** Clients see only their own bookings and certificates. Other clients' seats appear only as greyed-out "Booked". Full details are visible in Trainer admin and in the Sheet.
* **No double bookings.** Each booking is checked and saved inside a server lock, so two clients can never take the same seat.
* **Rules are enforced on the server too.** These include Part 2 at least 7 days after Part 1, Part 3 after Part 2, a 7-day lock after a no-show, and User Training fixed at 45 minutes.
* **"My progress" is saved in each client's browser.** A client who switches device or clears their browser starts fresh. Their old bookings stay in the Sheet and in Trainer admin.
* **Google Workspace accounts.** If the "Anyone" option is missing, your Workspace admin has blocked external access. Use a personal Gmail account to deploy, or ask the admin to allow it.
* **Embedding.** The page can be embedded in your website with an `<iframe src="WEB_APP_URL">`.
* **Editing in the Sheet.** You can edit the Sessions tab directly, for example a trainer name or capacity. Keep dates as `YYYY-MM-DD` and times as `HH:MM` (24-hour).
