// 沒有伺服器的版本（例如 GitHub Pages）怎麼收回饋。有伺服器時不看這裡，信箱設定在 .env，不會外流。
// 這個檔案是公開的，寫在這裡的信箱任何人都看得到。
// 建議用這個：Google 表單的「預先填入的連結」。表單只要一題「詳答」，用選單的「預先填寫表單」取得連結，在那題隨便打幾個字。
// 回饋會直接進到表單的「回覆」，在那裡打開「收到新回覆時傳送電子郵件通知給我」就會寄信。填了這個就不會用下面的 FormSubmit。
export const FEEDBACK_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSf9gqU-a2U3Tr80uLiipcKC7XijB_pUdqxmGg1D6pQR5AmNLQ/viewform?usp=pp_url&entry.1339066363=test';
// 自動寄信用的 FormSubmit 收件代號：填信箱，或開通後他們給的那串代號（這樣信箱就不會公開）。
// 第一則回饋會觸發確認信，點了信裡的連結才會開始收信。留空就不自動寄。
export const FEEDBACK_SEND = '';
// 自動寄不出去時，請玩家自己寄到這個信箱。留空就只給「複製內容」。
export const FEEDBACK_EMAIL = '';
