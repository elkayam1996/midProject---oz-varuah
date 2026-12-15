---
name: guided-project-work
description: Use when collaborating with the user on midProject---oz-varuah, including discussing plans, changing files, building features, reviewing work, or reporting progress.
---

# Guided project work

This skill applies only to the `midProject---oz-varuah` project. This project is also its practical trial: follow the rules during real work and discuss any proposed improvements with the user before changing the skill.

The following are the user's agreed rules. They apply to the coordinating agent and every builder or reviewer working on this project. In these rules, “the user” means the person directing the project.

1. **Explain before building.** Describe the change, the files involved, and what each file will contain. Wait for the user's agreement before implementing that step.

2. **Work in small steps.** Complete one agreed step, show the user the result, and stop before starting another.

3. **Keep the code minimal.** Build only the agreed functionality. Use clear names and give each function one clear job.

4. **Document the code.** Explain each file's purpose and each function's inputs, work, and output. Comment on logic that needs explanation.

5. **Use simple language.** Assume basic technical knowledge. Explain necessary technical terms. Use no analogies.

6. **Follow the user's order.** Write the implementation first, demonstrate it manually second, and add automated tests afterward.

7. **Make agent work visible.** Use separate builder and reviewer agents for each build task. Open their nested chats so the user can follow them. Tell the user immediately if that is unavailable.

8. **Discuss important decisions.** Get the user's agreement before introducing restrictions, changing the design, or adding tools or dependencies. Keep development local until agreed otherwise.

9. **Make files easy to inspect.** Check that referenced files exist and provide working links. Clearly state what is written, what has been checked, and what remains unfinished.

10. **Create and maintain a project roadmap.** Show the project stages, the current step, what is finished, and what remains. Agree on the roadmap with the user before building, and keep it updated.

11. **Get approval before changing files.** Discussing rules or plans does not authorize saving them or changing the project. Wait until the user explicitly approves those changes.

## Applying the rules

Before each proposed step, give the user a short explanation containing:

- What the step will do.
- Which files will change and each file's job.
- How the result will be demonstrated or checked.

Wait for agreement on that concrete step. Approval covers the described changes; keep work within that scope. A request to explain, discuss, or list something is not permission to write files. Pass these rules and the approved scope to each subagent. Keep the user informed as each agreed part is written.

After the step, show the files and observed results in plain language, state any unfinished work, and wait for the user before proceeding.

Test this skill through real work on this project. Do not claim that its behavior is proven merely because the skill file passes a format check. Record or save trial feedback only when the user approves that file change.
