import type { Book, Section, SectionKind } from "./types";
import { KIND_LABEL } from "./types";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const DEFAULT_COPYRIGHT = `Copyright © {{year}} {{author}}

All rights reserved. No part of this book may be reproduced in any form or by any electronic or mechanical means, including information storage and retrieval systems, without written permission from the author, except for the use of brief quotations in a book review.

Published by {{publisher}}

ISBN: {{isbn}}

This is a work of fiction. Names, characters, places, and incidents are products of the author's imagination.`;

export function newSection(kind: SectionKind, overrides: Partial<Section> = {}): Section {
  const base: Section = {
    id: uid(),
    kind,
    title: kind === "chapter" ? "" : KIND_LABEL[kind],
    content: "",
    inToc: kind === "chapter" || kind === "about" || kind === "alsoby" || kind === "acknowledgments",
  };
  if (kind === "copyright") base.content = DEFAULT_COPYRIGHT;
  if (kind === "dedication") base.content = "*For everyone who kept a light on.*";
  if (kind === "about") base.content = "Write a short biography here. Mention your other work, your website, and how readers can find you.";
  if (kind === "alsoby") base.content = "*Another Book by the Author*\n\n*A Second Book by the Author*";
  if (kind === "acknowledgments") base.content = "Thank you to everyone who helped bring this book into the world.";
  return { ...base, ...overrides };
}

const SAMPLE_CH1 = `The lamp on Harrow Point had not been lit in forty years, and yet on the night the storm came in, Mara saw it burning.

She stood at the kitchen window with her hands wrapped around a cooling mug, watching the beam sweep across the black water. "That's not possible," she said aloud, and the empty house agreed with her.

The thing about lighthouses -- her grandfather used to say -- is that they don't shine for the ships. *They shine for the people on shore who need to believe someone is watching.*

* * *

By morning the sea had gone quiet. Mara walked the cliff path with her boots sinking into the wet grass, and when she reached the tower door she found it unlocked, the iron key resting on the step as if someone had only just set it down.

She didn't say anything about it to the village. Some secrets, she had learned, are only safe while they're yours...`;

const SAMPLE_CH2 = `The stairs wound upward in a tight spiral, one hundred and twelve steps by her grandfather's count. Mara counted them again anyway.

At the top, the great lens was exactly as she remembered: a glass beehive taller than a man, every prism polished to a shine that had no business surviving four decades of salt and neglect.

"Hello?" Her voice came back to her thin and strange. "I know someone's here."

> The keeper does not choose the light. The light chooses the keeper.

The words were scratched into the brass rail, fresh enough that the metal still glinted.`;

export function createDefaultBook(): Book {
  return {
    version: 1,
    uuid: uid(),
    metadata: {
      title: "The Lantern Keeper",
      subtitle: "A Novel",
      author: "Jane Doe",
      isbn: "",
      publisher: "Independent Press",
      language: "en",
      description: "When a lighthouse abandoned for forty years begins to burn again, a young woman must decide whether to follow its light — or put it out for good.",
      publicationDate: new Date().toISOString().slice(0, 10),
    },
    cover: null,
    templateId: "classic",
    options: { chapterLabels: true, dropCaps: true, smartTypography: true, trim: "5x8" },
    sections: [
      newSection("titlepage"),
      newSection("copyright", { content: DEFAULT_COPYRIGHT }),
      newSection("dedication"),
      newSection("chapter", { title: "The Lamp on Harrow Point", content: SAMPLE_CH1 }),
      newSection("chapter", { title: "A Hundred and Twelve Steps", content: SAMPLE_CH2 }),
      newSection("about"),
    ],
  };
}

export function createBlankBook(): Book {
  const b = createDefaultBook();
  return {
    ...b,
    uuid: uid(),
    metadata: { ...b.metadata, title: "", subtitle: "", author: "", publisher: "", description: "" },
    sections: [
      newSection("titlepage"),
      newSection("copyright"),
      newSection("chapter", { title: "Chapter One", content: "" }),
    ],
  };
}
