import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../../src/App.jsx";
export const renderAt = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
export const ev = (i, over = {}) => ({ id: `id${i}`, slug: `event-${i}`, title: `Event ${i}`, summary: `Summary ${i}`, description: `Desc ${i}`, date_label: `Jan ${i}`, event_date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`, location: "Rawalpindi", cover_image_url: `https://img.test/e${i}-cover.jpg`, cover_image_aspect_ratio: "4:3", gallery_urls: [`https://img.test/e${i}-a.jpg`], gallery_image_settings: {}, ...over });
