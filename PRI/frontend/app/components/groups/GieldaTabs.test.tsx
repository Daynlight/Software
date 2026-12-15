import { render, screen } from "@testing-library/react";
import GieldaTabs from "./GieldaTabs";

describe("GieldaTabs", () => {
  it("marks the active tab and links both views", () => {
    render(<GieldaTabs active="students" />);

    expect(screen.getByRole("link", { name: "Grupy" })).toHaveAttribute(
      "href",
      "/gielda",
    );
    expect(
      screen.getByRole("link", { name: "Studenci szukający grupy" }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Grupy" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
