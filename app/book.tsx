import { Logo } from "./icons";

type Props = { title: string; mood: "ringing" | "listening" | "thinking" | "resting" };

/** The closed book. Decorative: say its title in text nearby. */
export default function Book({ title, mood }: Props) {
  const size = title.length > 60 ? "small" : title.length > 24 ? "medium" : "large";
  return (
    <div className="book-stage" data-mood={mood} aria-hidden="true">
      <div className="book">
        <div className="book-back" />
        <div className="book-edge" />
        <div className="book-foot" />
        <div className="book-leaf" />
        <div className="book-cover">
          <span className="book-title" data-size={size}>{title}</span>
          <Logo />
        </div>
      </div>
      <div className="book-shadow" />
    </div>
  );
}
