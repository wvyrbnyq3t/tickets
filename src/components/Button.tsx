import type { ButtonHTMLAttributes } from "react";
type Props = ButtonHTMLAttributes<HTMLButtonElement> & {size?: "sm" | "md" | "lg"};
export function Button({size="md",className="",type="button",...props}:Props){
  return <button type={type} className={("c-button "+className).trim()} data-size={size} {...props}/>;
}
