# Design checklist

One standard for a good Bloom screen. The designer draws to it, and an **auditor**, a new agent that
has not seen the design conversation, reads the frames against it.

Findings advise. In one pass, the designer fixes each one or rejects it with a reason, and the product
owner sees the ones left open. Only the product owner picks a direction and
[approves a design](../../../docs/agents/design.md#approval).

## Questions

Answer each with yes or no for every frame, by pointing at an element. A question about something the
frame does not have, such as a failed state, is a yes.

1. **Answer first.** Is the answer to the screen's main question the most prominent thing on it?
   ([focal point](../../../DESIGN.md#screens))
2. **Grouped.** Do related items sit together, apart from unrelated ones?
3. **Strong color.** Is strong color only on what matters most?
   ([one primary action](../../../DESIGN.md#screens))
4. **Said once.** Is every fact, label and explanation there only once? The same words in row after row
   are a no.
5. **Nothing to remove.** Would the screen lose its answer with any one element gone?
6. **Short lists.** Count the rows of each list. Does it stop at the few that answer the main question,
   with the rest behind one tap? A list the person opened on request may be long.
7. **Ways on and back.** Can the person see the next step and the way back?
8. **Empty or failed.** Does an empty or failed state say what to do next?

Copy tests, for every line of text, label and button:

9. **One meaning.** Is there only one way to read it? Try it alone, as someone who skims, and look for a
   second meaning.
10. **Human.** Would a person say it out loud to a friend?
11. **Named result.** Does a button or link name what happens after the tap?
12. **Shortest.** Is it as short as it can be without losing its meaning?
13. **One name.** Does each thing have the same name in every frame?

## Auditor

Start the auditor without a fork of the conversation; in Claude Code, on Opus. Give it this file and
only these inputs, with nothing about who drew the frames, why, or which one is recommended:

- the screenshots, one file for each frame;
- the design brief: what the person comes to the screen to find out, and what state each frame shows;
- the [taste list](../../../DESIGN.md#taste).

Auditor, work in this order, from those inputs alone:

1. **Read as the person.** For each frame, write what the screen says in one sentence, naming what you
   noticed first. Then write what each line of copy means, with every other meaning it could have. Finish
   this for all frames before the questions, while your first reading is fresh.
2. **Answer the questions.** Answer every question for every frame, then hold the frame against each entry of
   the taste list. Take each frame, and each direction, by itself, without comparing or ranking.
3. **Report the findings.** Give one line for each no: the question number or taste entry, the frame, the
   element, and the effect on the person. Report a problem once, under the question that fits best, and
   name every frame that has it. End with the frames that have no findings.

Report only what a person would trip over: a no without an effect you can name is a yes. The report holds
the readings and the findings, without scores, praise or a recommended direction.
