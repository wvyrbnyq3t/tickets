const format = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export function CapacityInput({initial, min, onValue}: {
  initial: number | string; min: number; onValue?: (digits: string) => void;
}) {
  return <input type="text" name="limit" inputMode="numeric" required
    defaultValue={format(String(initial))}
    onInput={e=>{
      const input=e.currentTarget;
      const raw=input.value.normalize("NFKC");
      const digits=raw.replaceAll(",","");
      if (!/^\d*$/.test(digits)) {
        input.setCustomValidity("整数を入力してください。");
        return;
      }
      const before=raw.slice(0,input.selectionStart ?? raw.length).replaceAll(",","").length;
      const formatted=format(digits);
      if(input.value!==formatted) {
        input.value=formatted;
        let caret=0, count=0;
        while(caret<formatted.length && count<before) if(formatted[caret++]!==",") count++;
        input.setSelectionRange(caret,caret);
      }
      input.setCustomValidity(digits && (Number(digits)<min || Number(digits)>10000000)
        ? min.toLocaleString("ja-JP")+"〜10,000,000枚の範囲で入力してください。" : "");
      onValue?.(digits);
    }}/>;
}
