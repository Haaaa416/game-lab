// 沒有伺服器的版本（例如 GitHub Pages）怎麼收回饋。有伺服器時不看這裡，信箱設定在 .env，不會外流。
// 這個檔案是公開的，寫在這裡的信箱任何人都看得到。
// 自動寄信用的 FormSubmit 收件代號：填信箱，或開通後他們給的那串代號（這樣信箱就不會公開）。
// 第一則回饋會觸發確認信，點了信裡的連結才會開始收信。留空就不自動寄。
export const FEEDBACK_SEND = 'jia.md14@nycu.edu.tw';
// 自動寄不出去時，請玩家自己寄到這個信箱。留空就只給「複製內容」。
export const FEEDBACK_EMAIL = 'jia.md14@nycu.edu.tw';
