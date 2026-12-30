# perceptual requirements

how to turn "it must look nice" into something that can fail, then make it pass.

"nice" is not vague because it is subjective. it is vague until you say nice to whom, next to what, and how often. people's answers are measurements. treat them that way.

## the method

1. **keep the word, then find what is under it.** show a few people the software and ask what they would change. their answers are your guesses at the causes: crowded, dull, hard to read. this step gives ideas, not proof.
2. **choose the judges.** the people the software is for, who have not seen it. if only the author's taste matters, write `judges: the author` and claim no more than that.
3. **choose the claim.** it decides the comparison:

   | you want to say | show | ask | guessing gives |
   |---|---|---|---|
   | it got nicer | the new version beside the old | which looks nicer? | half |
   | it is about as nice as X | ours beside X | which looks nicer? | half |
   | it passes for the real thing | ours beside the real thing | which one is real? | half |
   | people can perceive it | trials with a right answer | was it above or below you? | half |

   ask people to choose, not to score. two people's "7 out of 10" are not the same 7.
4. **make it fair.** hide which is ours. shuffle order and sides. match size, screen, volume and content, so the only difference is the one you are asking about. use several screens, not your best one.
5. **set the pass mark first.** write down the number of judges, the pass mark and who is left out, and commit it before the first answer.
6. **run it once.** do not stop early because it is going well. report every answer.
7. **if it fails, change one cause from step 1 and test again** with new judges. people who have already answered are no longer fresh, and repeated tries at one pass mark will eventually pass by luck.
8. **guard it.** find something a machine can measure, or a [checked model](#people-or-a-model-standing-in), that tracked people's answers, check that it also predicts answers it was not chosen from, then test it on every build. when the design moves outside what people saw, ask people again.

## pass marks

one judge, one vote. a judge who sees several screens still casts one vote, for the version they chose most often; use an odd number of screens.

**to show it is better:** something no better than the other version would reach this mark at most 5% of the time.

| judges | pass mark | chance of passing if 70% of people truly prefer it |
|---|---|---|
| 20 | 15 | 42% |
| 40 | 26 | 81% |
| 60 | 37 | 94% |

**to show it is about as nice:** here "about as nice" means more than 35% of people would choose ours. that 35% is a choice; make your own before the test. something at 35% or below would reach this mark at most 5% of the time.

| judges | pass mark | chance of passing if people truly split evenly |
|---|---|---|
| 40 | 20 | 56% |
| 60 | 28 | 74% |
| 100 | 44 | 90% |

small tests miss real improvements. a fail with 20 judges means "not shown", not "not nice". in the same way, "nobody could tell them apart" needs its own margin: a test too small to notice a difference has not shown there is none.

for a sound or sight with a right answer, one person can do all the trials, and the first table still works with trials in place of judges. the result is then about that person.

## people, or a model standing in

people are slow, so you cannot ask them about every build. a vision model (a VLM) can stand in between human tests, if it earns it. it earns it for one question, one kind of judge and one kind of picture at a time.

1. **collect pairs people have already judged**, where most of them agreed. include close calls and bad pages, not only easy ones.
2. **write the prompt using some of the pairs. keep at least 40 aside** that neither you nor the model has used.
3. **ask about each kept pair twice, with the sides swapped.** if the answer changes with the side, count it as a miss.
4. **compare with the people's majority.** at 37 or more matches out of 40, a model that truly agrees 80% of the time or less would get through at most 5% of the time. 80% is a choice, like the 35% above. also check how often one person agrees with the rest: do not expect a model to beat that.
5. **pin it.** record the model, its version, the prompt and the date. a new model, a new prompt or a new style of design means doing this again.
6. **keep checking.** ask people again before a release, and whenever the model and a person disagree about something that matters.

| result | the line in the spec |
|---|---|
| people passed it | no tag: the count, the pass mark and the date |
| a checked model passed it | no tag: the same, plus `by proxy` and a link to the check |
| an unchecked model liked it | `[partial: not yet judged]` |

a still picture hides motion, sound, touch and delay. a model that sees only screenshots can stand in only for what a screenshot shows. it also cannot stand in for people whose sight differs from the judges it was checked against.

mark a model's answers as model-made and store them apart from people's. never use them as the human answers in a later check, or as training data.

## traps

- **the author judging their own work.** they know which is theirs.
- **an unfair rival.** beating a bad page shows only that ours is less bad.
- **counting answers as people.** 10 answers each from 4 friends is 4 judges, not 40.
- **moving the pass mark** after seeing the answers.
- **chasing the measurement.** once a guard is the goal, it stops tracking what people see.
- **counting model runs as people.** a model asked 40 times is one judge asked 40 times.
- **letting a model judge its own work.** use a different one from the one that built the page.
- **forgetting who is missing.** include people with low vision, color blindness or hearing loss if they will use it.

judges take part by choice, know what is recorded, and are not named in the results.

## example

a rain sound for a game. the requirement is "the rain sounds close".

before the test:

```markdown
- the rain sounds close. [partial: built, not yet judged]
  - judges: 40 players on headphones who have not heard it
  - asked: "in which clip is the rain closer to you?", new sound beside the old, same loudness, order shuffled, three scenes
  - passes: 26 or more choose the new sound
```

after it, if 31 of 40 chose the new sound (made-up numbers):

```markdown
- the rain sounds close: 31 of 40 players heard it as closer than the old sound (pass mark 26, 2027-01-15).
  - guard: the ratio of direct to echoed sound stays within the range those players heard
```

the loudness is matched because louder sounds seem closer. without that, the test might only show that the new clip is louder.
