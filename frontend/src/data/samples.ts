export interface OfferSample {
  id: string;
  label: string;
  badge: string;
  tone: 'danger' | 'amber' | 'safe';
  summary: string;
  text: string;
}

export const OFFER_SAMPLES: OfferSample[] = [
  {
    id: 'lookalike-fee',
    label: 'Lookalike Offer Letter',
    badge: 'Fee + UPI + Impersonation',
    tone: 'danger',
    summary: 'Invented company impersonation with ₹2,499 registration fee & urgency',
    text: `Congratulations! You are selected as Software Engineer Intern at Brightleaf Systems.
Stipend: Rs 25,000 per month (Remote / Hybrid).
Please pay Rs 2,499 refundable registration & verification fee to hr.bright@okaxis within 30 minutes or lose your seat.
Send your Aadhaar card copy to complete onboarding.
HR Desk: offer@brightleaf-careers.example
Portal: https://brightleaf-careers.example/confirm`,
  },
  {
    id: 'whatsapp-task',
    label: 'WhatsApp Direct Joining',
    badge: 'Hard Rule Trigger',
    tone: 'danger',
    summary: 'No interview, ID card fee, WhatsApp redirect & bit.ly link',
    text: `URGENT HIRING! Work from home! Direct joining, no interview required.
Company: Apex Cloud Works
Role: Junior Data Associate
Salary: Rs 32,000/month.
Pay Rs 499 for ID card and gate pass to confirm your slot today. Only 2 seats left!
Contact immediately on WhatsApp: 9876543210 or fill https://bit.ly/apex-join-fast`,
  },
  {
    id: 'unproven-startup',
    label: 'Unproven Small Startup',
    badge: 'Missing Proof → Verify',
    tone: 'amber',
    summary: 'Polite internship email from a free Gmail address with no company website',
    text: `Hi there,
Company: Tiny Startup Labs
Role: Frontend Intern
We really enjoyed speaking with you during yesterday's technical round.
We would like to offer you a 3-month internship with a stipend of Rs 15,000 per month.
Please reply to asha.founder@gmail.com to confirm your start date.`,
  },
  {
    id: 'genuine-offer',
    label: 'Clean Verified Offer',
    badge: 'No Red Flags',
    tone: 'safe',
    summary: 'Consistent offer with no fees, no urgency, and clear interview trail',
    text: `Dear Candidate,
Company: Infosys
Role: Systems Engineer
After completing your technical and HR interviews, we are pleased to offer you the position of Systems Engineer.
Compensation: Rs 6,25,000 per annum.
We never charge any registration, security, or training fee at any stage of hiring.
Please write to talent@infosys.com or check the official careers portal at https://www.infosys.com/careers/`,
  },
];
