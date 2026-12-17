# YouTube Shorts professional package

This file is the design reference for the YouTube Shorts path. It is not a runtime prompt. No model call loads it. Each operation that later needs a model gets its own short instruction file, and that file receives only the approved artifact for that step.

About 50 seconds is the target for the first Short. It is not a required length for every later Short. The approved content brief sets the length.

Techniques are chosen for the story. A beat does not have to carry a question, a reveal, and a withhold. Do not invent a personal experience, a medical benefit, a conflict, or a historical conversation to hold attention.

## Responsibilities

- Content brief: angle, audience, opening approach, progression, payoff, duration, what may be said, and qualifications. It does not write the spoken lines or the image prompts.
- Spoken story: the words the viewer hears, the order of information, and the claim bindings those words are allowed to use. One copy, on the project script.
- Beat: one job. It may hold several spoken lines.
- Visual shot: one picture setup. Several shots may cover one beat. A timeline cut is at most the project's max cut, about 3 seconds for Shorts. That maximum is not the number of files to generate. One generated clip may be used by more than one cut. A still may hold for the length of the words.
- On-screen text: shorter than the narration, stored on the cut, not painted into the image.
- Resources: the owner picks an existing actor, place, wardrobe, voice, or prop, or leaves the shot without a person. Nothing in the libraries is generated automatically.
- Production prompt: the existing compiler writes the model prompt from the approved shot. It does not rewrite the story.
- Timeline and export: voice timing sets the cut length under the maximum. The owner approves the finished video. A mock draft and a blocked brief cannot be approved.

The public YouTube headline is not the confirmed story title and not the first spoken line.
