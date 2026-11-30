// Shows the AI's Markdown-like reply as real formatting: **bold**, *italic* and
// bullet or numbered lists. It builds React elements (never HTML), so text coming
// from the AI cannot inject markup.

// "* item", "- item", "• item", "1. item" or "1) item".
const LIST_ITEM = /^\s*(?:[*\-•]|(\d+)[.)])\s+(.*)$/;

function Inline({ text }) {
  return text.split(/(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

// Groups the lines into paragraphs and lists, keeping consecutive list items together.
function toBlocks(text) {
  const blocks = [];
  let list = null;

  text.split("\n").forEach((line) => {
    const match = line.match(LIST_ITEM);
    if (match) {
      const ordered = match[1] !== undefined;
      if (!list || list.ordered !== ordered) {
        list = { ordered, items: [] };
        blocks.push(list);
      }
      list.items.push(match[2]);
      return;
    }
    list = null;
    if (line.trim()) blocks.push({ text: line });
  });

  return blocks;
}

export default function RichText({ text }) {
  // Without lists the reply stays inline, so it can sit inside a paragraph.
  if (!text.split("\n").some((line) => LIST_ITEM.test(line))) {
    return <Inline text={text} />;
  }

  return toBlocks(text).map((block, index) => {
    if (!block.items) {
      return (
        <p key={index}>
          <Inline text={block.text} />
        </p>
      );
    }
    const List = block.ordered ? "ol" : "ul";
    return (
      <List key={index}>
        {block.items.map((item, itemIndex) => (
          <li key={itemIndex}>
            <Inline text={item} />
          </li>
        ))}
      </List>
    );
  });
}
