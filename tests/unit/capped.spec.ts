// No máximo 30 itens à vista; o resto recolhido.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Capped } from "../../src/components/Capped";

const html = (n: number) =>
  renderToStaticMarkup(createElement(Capped<number>, { items: [...Array(n).keys()], render: (l: number[]) => createElement("ul", null, l.map((i) => createElement("li", { key: i }))) }));

test("30 à vista e o resto em details", () => {
  expect(html(30)).not.toContain("<details");
  const [open, closed] = html(75).split("<details>");
  expect(open!.match(/<li/g)).toHaveLength(30);
  expect(closed).toContain("Mais 45 itens");
  expect(closed!.match(/<li/g)).toHaveLength(45);
});
