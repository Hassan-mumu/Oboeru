import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("Socle de tests Frontend Oboeru", () => {
  it("rend un composant React 19 dans jsdom", () => {
    render(<main><h1>Oboeru</h1></main>);
    expect(screen.getByRole("heading", { name: "Oboeru" })).toBeInTheDocument();
  });
});