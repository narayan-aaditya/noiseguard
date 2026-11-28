/* ==========================================================
   NOISEGUARD — TEAM, GUIDE & PROJECT DETAILS
   This is the ONLY file you need to edit for names and details.
   ==========================================================

   HOW TO EDIT (read once, 1 minute)
   ---------------------------------
   1. Open this file in Notepad (or any text editor).
   2. Look for the lines that look like     name: "",
   3. Type your text BETWEEN the two quote marks:   name: "Aditya Narayan",
   4. Save the file (Ctrl + S). Then refresh the website (F5).
   5. The details now appear on the About page, in the footer and
      at the top of every PDF report.

   RULES (these keep the site safe from errors)
   --------------------------------------------
   - Only type between the quote marks "  ".
   - Do NOT delete the quote marks, the commas at the end of lines,
     the curly brackets { }  or the square brackets [ ].
   - Do NOT use a double quote (") inside your text.
     Wrong:  name: "Rahul "Rocky" Sharma",     Right:  name: "Rahul Sharma",
   - Leave a field empty ("") if you do not have the detail yet.
     An empty field is hidden together with its heading. If everything
     is empty, the whole Team & Guide card is hidden.
   - A team member whose name is empty is simply not shown.
     You can fill 1, 2, 3 or all 4 members.
   - If you make a mistake, the website still works. Only the details
     will be hidden. Fix the typo and refresh.

   TIP: before editing, make a copy of this file and keep it as a backup.
   ========================================================== */

window.NOISEGUARD_DETAILS = {

  /* ----- About the project ----- */
  projectTitle:    "",   // example: "Smart System for Monitoring and Controlling Urban Noise Pollution"
  university:      "",   // example: "Your University Name"
  department:      "",   // example: "Department of Computer Science and Engineering"
  submissionDate:  "",   // example: "15 November 2026"

  /* ----- Guide / Professor ----- */
  guideName:        "",  // example: "Prof. Full Name"
  guideDesignation: "",  // example: "Assistant Professor, Environmental Studies"

  /* ----- Team members (up to 4) ----- */
  members: [
    { name: "", roll: "", role: "" },   // Member 1   role example: "Team leader"
    { name: "", roll: "", role: "" },   // Member 2   role example: "Design and testing"
    { name: "", roll: "", role: "" },   // Member 3
    { name: "", roll: "", role: "" }    // Member 4
  ],

  /* ----- Help page (optional) ----- */
  // 1) helpEmail: the project email that receives help requests.
  //    When a visitor presses "Send", their own email app opens with the
  //    message ready, addressed to this email. (A website without a server
  //    cannot hide this address completely, so use a PROJECT email,
  //    not your personal one.)
  helpEmail: "victuslap.adi@gmail.com",           // example: "noiseguard.project@gmail.com"

  // 2) helpFormLink: OPTIONAL. If you create a free Google Form for help
  //    requests, paste its link here. Then your email stays fully private
  //    and a button "Open support form" appears on the Help page.
  helpFormLink: ""         // example: "https://forms.gle/xxxxxxxx"
};
