// 一張牌桌：驅動任何一套規則，負責輪到電腦時自動下、逾時代打。
// 瀏覽器的單機模式與伺服器的連線房間用的是同一個類別。
export class Table {
  /** @param {{rules:object, auto:(seat:number)=>boolean, state?:object, opt?:object, onChange:Function, botDelay?:number, turnLimit?:number, rng?:Function, style?:(seat:number)=>object}} o  style 是電腦的打法偏好，見 personas.js */
  constructor(o) {
    Object.assign(this, { botDelay: 700, turnLimit: 0, rng: Math.random, history: [] }, o);
    this.state = o.state || o.rules.create(this.rng, o.opt);
    this.timer = null;
  }
  start() { this.changed(); }
  stop() { clearTimeout(this.timer); this.stopped = true; }
  act(seat, move) {
    this.rules.act(this.state, seat, move, this.rng);
    this.changed();
  }
  resign(seat) { this.rules.resign?.(this.state, seat); this.changed(); }
  changed() {
    if (this.stopped) return;
    this.deadline = 0;
    this.pump();
    this.onChange(this.state);
  }
  /** 重新安排下一個自動動作（有人斷線或回來時也要呼叫） */
  pump() {
    clearTimeout(this.timer);
    if (this.stopped || this.rules.result(this.state)) return;
    // 有自己時鐘的遊戲（你畫我猜）：時間到就讓規則往下走
    if (this.rules.deadline) {
      this.timer = setTimeout(() => { this.rules.timeout(this.state, this.rng); this.changed(); }, Math.max(0, this.rules.deadline(this.state) - Date.now()));
      return;
    }
    const who = this.rules.actors(this.state);
    const bot = who.find((s) => this.auto(s));
    if (bot !== undefined) this.timer = setTimeout(() => this.play(bot), this.state.phase === 'between' ? 50 : this.botDelay);
    else if (this.turnLimit && who.length) {
      this.deadline ||= Date.now() + this.turnLimit;
      this.timer = setTimeout(() => this.play(who[0]), Math.max(0, this.deadline - Date.now()));
    }
  }
  play(seat) {
    if (this.stopped) return;
    this.act(seat, this.rules.bot(this.rules.view(this.state, seat), seat, this.rng, this.style?.(seat)));
  }
}
