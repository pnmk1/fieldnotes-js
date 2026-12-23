import React, { useState } from "react";

export default function Gallery({ items, initialIndex }) {
  const [index, setIndex] = useState(initialIndex);
  const item = items[index];

  function select(next) {
    const target = (next + items.length) % items.length;
    setIndex(target);
    const url = new URL("/", window.location.origin);
    url.hash = "atlas";
    url.searchParams.set("plate", items[target].number);
    window.history.replaceState(null, "", url);
    return target;
  }

  function handleKey(event) {
    const positions = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 };
    if (event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    const next = select(positions[event.key]);
    event.currentTarget.querySelectorAll("button")[next].focus();
  }

  return <>
    <div className="plate">
      <div className="plate-img"><img src={item.image} alt={item.alt} width="920" height="430" /></div>
      <div className="plate-copy" aria-live="polite">
        <span className="eyebrow">{item.tag} / {item.number} · {item.area}</span>
        <h3>{item.title}</h3><p>{item.description}</p>
        <p className="task"><strong>Проверить себя</strong>{item.task}</p>
        <a href={item.link}>{item.resource} ↗</a>
      </div>
    </div>
    <div className="gallery-controls">
      <div className="plate-index" role="group" onKeyDown={handleKey} aria-label="Выбор схемы">
        {items.map((entry, position) => <button key={entry.number} aria-label={entry.number + " · " + entry.title}
          aria-pressed={position === index}
          onClick={() => select(position)}>{entry.number} <span>{entry.title}</span></button>)}
      </div>
      <div className="arrows"><button onClick={() => select(index - 1)} aria-label="Предыдущая схема">←</button>
        <button onClick={() => select(index + 1)} aria-label="Следующая схема">→</button></div>
    </div>
  </>;
}
