import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { errorIssues, errorMessage } from '@/lib/api';
import { PROMPT_KINDS, blankQuestion, newOption, placeQuestionIssues, questionDraft, readQuestion } from '@/lib/draft';
import { cn } from '@/lib/utils';
import {
  useCreateQuestionMutation,
  useGetQuestionQuery,
  useSetQuestionStatusMutation,
  useUpdateQuestionMutation,
} from '@/features/content/contentApi';
import { QuestionPreview } from '@/components/figures/previews';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardHeading, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  Toolbar,
  ToolbarDescription,
  ToolbarHeading,
  ToolbarPageTitle,
} from '@/components/layouts/layout-1/components/toolbar';
import DeleteItemDialog from './delete-item-dialog';
import { CODE, Choice, Field, FieldError, FormAlert, VISIBILITY } from './form-parts';

const LEVELS = [1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }));

const SHAPES = `{ "t": "circle", "cx": 50, "cy": 50, "r": 30 }
{ "t": "rect", "x": 20, "y": 20, "w": 60, "h": 60, "rot": 45 }
{ "t": "ngon", "cx": 50, "cy": 50, "r": 30, "n": 5 }
{ "t": "star", "cx": 50, "cy": 50, "r": 30, "n": 5 }
{ "t": "line", "x1": 10, "y1": 10, "x2": 90, "y2": 90 }
{ "t": "poly", "pts": [[10, 90], [50, 10], [90, 90]], "closed": true }`;

const code = 'rounded bg-muted px-1 py-0.5 font-mono text-[0.6875rem] text-foreground';

function FigureHelp() {
  return (
    <details className="text-xs text-muted-foreground">
      <summary className="w-fit cursor-pointer text-sm font-medium text-primary">How to write a figure</summary>
      <p className="mt-2">
        A figure is a drawing area (<span className={code}>w</span> wide and <span className={code}>h</span> high,
        usually 100 by 100) with a list of shapes. Positions count from the top left corner. These are the shapes:
      </p>
      <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 font-mono text-[0.6875rem] leading-relaxed text-foreground">
        {SHAPES}
      </pre>
      <p className="mt-2">
        <span className={code}>ngon</span> is a regular polygon with <span className={code}>n</span> sides (3 is a
        triangle); <span className={code}>rot</span> turns a shape by that many degrees. Every shape except a line can
        take <span className={code}>"fill"</span>: <span className={code}>"solid"</span>,{' '}
        <span className={code}>"tint"</span> or <span className={code}>"hatch"</span>.{' '}
        <span className={code}>"sw"</span> is the width of the outline (3 if left out, 0 for none). The preview
        redraws as you type.
      </p>
    </details>
  );
}

/** The form for one right/wrong question, with what the visitor will see next to it. */
export default function QuestionForm({ overview, pool, itemId, back }) {
  const navigate = useNavigate();
  const isNew = itemId === 'new';
  const category = overview.categories.find((c) => c.id === pool.id);

  // Asked afresh every time the form opens: what is edited must be what is stored now.
  const loaded = useGetQuestionQuery(itemId, { skip: isNew, refetchOnMountOrArgChange: true });
  const [createQuestion] = useCreateQuestionMutation();
  const [updateQuestion] = useUpdateQuestionMutation();
  const [setQuestionStatus] = useSetQuestionStatusMutation();

  const [draft, setDraft] = useState(() => (isNew ? blankQuestion(category.id, category.prompt) : null));
  const [stored, setStored] = useState(null);
  // Missing things are pointed out once Save has been pressed, not while someone is still typing.
  const [attempted, setAttempted] = useState(false);
  const [fromServer, setFromServer] = useState({});
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Filled in once, from the first fresh answer. Saving makes the list ask
  // again, and that must not wipe what is on the form.
  useEffect(() => {
    if (!draft && loaded.data && !loaded.isFetching) {
      setStored(loaded.data);
      setDraft(questionDraft(loaded.data));
    }
  }, [draft, loaded.data, loaded.isFetching]);

  const title = isNew ? 'New question' : 'Edit question';

  if (!draft) {
    return (
      <div className="container">
        {loaded.error && loaded.error.status !== 401 ? (
          <FormAlert title="This question could not be opened">
            {errorMessage(loaded.error)}{' '}
            <Link className="underline" to={back}>
              Back to the list
            </Link>
          </FormAlert>
        ) : (
          <Skeleton className="h-96 rounded-xl" />
        )}
      </div>
    );
  }

  const { request, errors: found } = readQuestion(draft);
  const errors = attempted ? { ...fromServer, ...found } : fromServer;

  /** Change fields of the draft; what the server said about them no longer applies. */
  function change(patch, ...alsoClear) {
    setDraft((current) => ({ ...current, ...patch }));
    setFailure(null);
    setFromServer((current) => {
      const next = { ...current };
      for (const field of [...Object.keys(patch), ...alsoClear, 'form']) delete next[field];
      return next;
    });
  }
  const changeOption = (row, patch) =>
    change({ options: draft.options.map((other) => (other.uid === row.uid ? { ...other, ...patch } : other)) }, row.uid);

  function changeKind(kind) {
    // A pattern and a single figure start from different example drawings.
    // Swap the example, but never a drawing somebody has worked on.
    const untouched = draft.figure === blankQuestion(draft.category, draft.kind).figure;
    const figure = untouched ? blankQuestion(draft.category, kind).figure : draft.figure;
    change({ kind, figure }, 'cells', 'hole', 'cols', 'body');
  }

  async function save(event) {
    event.preventDefault();
    setAttempted(true);
    if (Object.keys(found).length > 0) {
      setFailure('Fill in what is marked in red above.');
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      if (isNew) await createQuestion(request).unwrap();
      else await updateQuestion({ id: itemId, ...request }).unwrap();
      toast.success(isNew ? 'Question added' : 'Question saved');
      navigate(back);
    } catch (error) {
      // A session that ran out sends the page to sign-in by itself.
      if (error?.status === 401) return;
      setFromServer(placeQuestionIssues(errorIssues(error), draft));
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await setQuestionStatus({ id: itemId, status: 'retired' }).unwrap();
      toast.success('Deleted. You can bring it back from "Deleted".');
      navigate(back);
    } catch (error) {
      if (error?.status === 401) return;
      setDeleting(false);
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <>
      <Helmet>
        <title>{`${title} - IQ Test Admin`}</title>
      </Helmet>

      <div className="container">
        <Toolbar>
          <ToolbarHeading>
            <ToolbarPageTitle>{title}</ToolbarPageTitle>
            <ToolbarDescription>
              <Link to={back} className="hover:text-primary">
                {category.label}
              </Link>
              <span className="text-muted-foreground">/</span>
              {isNew ? 'New' : 'Edit'}
            </ToolbarDescription>
          </ToolbarHeading>
        </Toolbar>

        {stored?.status === 'retired' && (
          <div className="mb-5">
            <FormAlert variant="warning" title="This question was deleted">
              Saving it brings it back, hidden unless you set it to Live.
            </FormAlert>
          </div>
        )}

        <form
          onSubmit={save}
          noValidate
          className="grid items-start gap-5 lg:gap-7.5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]"
        >
          <div className="grid min-w-0 gap-5 lg:gap-7.5">
            <Card>
              <CardHeader>
                <CardTitle>Question</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5">
                <Field label="It shows">
                  {(control) => (
                    <Select value={draft.kind} onValueChange={changeKind}>
                      <SelectTrigger {...control}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PROMPT_KINDS.map((kind) => (
                          <SelectItem key={kind.id} value={kind.id}>
                            {kind.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>

                <Field label="Question" hint="One line, shown above the options." error={errors.text}>
                  {(control) => (
                    <Input {...control} maxLength={200} value={draft.text} onChange={(e) => change({ text: e.target.value })} />
                  )}
                </Field>

                {draft.kind === 'text' && (
                  <Field
                    label="Details (optional)"
                    hint="What the question is about: the number series, the facts to reason from, or the situation."
                    error={errors.body}
                  >
                    {(control) => (
                      <Textarea
                        {...control}
                        rows={4}
                        maxLength={600}
                        value={draft.body}
                        onChange={(e) => change({ body: e.target.value })}
                      />
                    )}
                  </Field>
                )}

                {(draft.kind === 'figure' || draft.kind === 'pattern') && (
                  <Field
                    label={draft.kind === 'pattern' ? 'Pattern' : 'Figure'}
                    hint={draft.kind === 'pattern' ? 'The whole pattern, drawn as if nothing were missing.' : undefined}
                    error={errors.figure}
                  >
                    {(control) => (
                      <Textarea
                        {...control}
                        {...CODE}
                        rows={10}
                        value={draft.figure}
                        onChange={(e) => change({ figure: e.target.value })}
                      />
                    )}
                  </Field>
                )}

                {draft.kind === 'pattern' && (
                  <Field
                    label="Piece cut out"
                    hint="Where the gap is: left edge, top edge, width and height."
                    error={errors.hole}
                  >
                    {(control) => (
                      <Input
                        {...control}
                        {...CODE}
                        className="font-mono text-xs"
                        value={draft.hole}
                        onChange={(e) => change({ hole: e.target.value })}
                      />
                    )}
                  </Field>
                )}

                {draft.kind === 'matrix' && (
                  <>
                    <Field label="Columns" error={errors.cols} className="max-w-28">
                      {(control) => (
                        <Input
                          {...control}
                          type="number"
                          min={2}
                          max={6}
                          value={draft.cols}
                          onChange={(e) => change({ cols: e.target.value })}
                        />
                      )}
                    </Field>
                    <Field
                      label="Cells"
                      hint="One figure per cell, row by row, with null for the missing one."
                      error={errors.cells}
                    >
                      {(control) => (
                        <Textarea
                          {...control}
                          {...CODE}
                          rows={14}
                          value={draft.cells}
                          onChange={(e) => change({ cells: e.target.value })}
                        />
                      )}
                    </Field>
                  </>
                )}

                {draft.kind !== 'text' && <FigureHelp />}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardHeading>
                  <CardTitle>Options</CardTitle>
                  <CardDescription>Mark the correct one. Visitors get the options in a random order.</CardDescription>
                </CardHeading>
              </CardHeader>
              <CardContent className="grid gap-4">
                <RadioGroup value={draft.answer ?? ''} onValueChange={(answer) => change({ answer })} className="grid gap-2.5">
                  {draft.options.map((row, i) => (
                    <div
                      key={row.uid}
                      className={cn(
                        'flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg border border-border p-2.5 sm:flex-nowrap',
                        draft.answer === row.uid && 'border-green-500 bg-green-500/5',
                      )}
                    >
                      <div className="flex h-8.5 shrink-0 items-center gap-2">
                        <RadioGroupItem
                          value={row.uid}
                          id={`correct-${row.uid}`}
                          aria-label={`Option ${i + 1} is the correct one`}
                        />
                        <Label htmlFor={`correct-${row.uid}`} className="cursor-pointer text-xs text-muted-foreground">
                          Correct
                        </Label>
                      </div>
                      <div className="order-last grid w-full min-w-0 gap-1.5 sm:order-none sm:w-auto sm:grow">
                        {row.kind === 'text' ? (
                          <Input
                            aria-label={`Option ${i + 1}`}
                            aria-invalid={errors[row.uid] ? true : undefined}
                            maxLength={200}
                            value={row.text}
                            onChange={(e) => changeOption(row, { text: e.target.value })}
                          />
                        ) : (
                          <Textarea
                            {...CODE}
                            aria-label={`Option ${i + 1}, as a figure`}
                            aria-invalid={errors[row.uid] ? true : undefined}
                            rows={5}
                            value={row.figure}
                            onChange={(e) => changeOption(row, { figure: e.target.value })}
                          />
                        )}
                        <FieldError>{errors[row.uid]}</FieldError>
                      </div>
                      <div className="ms-auto flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => changeOption(row, { kind: row.kind === 'text' ? 'figure' : 'text' })}
                        >
                          {row.kind === 'text' ? 'Use a figure' : 'Use text'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          mode="icon"
                          aria-label={`Remove option ${i + 1}`}
                          title={draft.options.length <= 3 ? 'A question needs at least three options' : 'Remove'}
                          disabled={draft.options.length <= 3}
                          onClick={() =>
                            change(
                              {
                                options: draft.options.filter((other) => other.uid !== row.uid),
                                ...(draft.answer === row.uid ? { answer: null } : {}),
                              },
                              row.uid,
                            )
                          }
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  ))}
                </RadioGroup>
                <FieldError>{[errors.options, errors.answer].filter(Boolean).join(' ')}</FieldError>
                <Button
                  type="button"
                  variant="outline"
                  className="w-fit"
                  disabled={draft.options.length >= 8}
                  onClick={() => change({ options: [...draft.options, newOption(draft.options.at(-1)?.kind ?? 'text')] })}
                >
                  <Plus />
                  Add option
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Where it goes</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5">
                <Field label="Kind of question" hint="Every quiz that asks this kind of question draws from the same ones.">
                  {(control) => (
                    <Select value={draft.category} onValueChange={(next) => change({ category: next })}>
                      <SelectTrigger {...control}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {overview.categories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
                <Choice
                  label="Level"
                  hint="1 is the easiest, 5 the hardest. A quiz picks the level that fits how the visitor is doing."
                  value={draft.difficulty}
                  options={LEVELS}
                  onChange={(difficulty) => change({ difficulty })}
                />
                <Choice
                  label="Visibility"
                  hint="Hidden keeps it out of every quiz until you are happy with it."
                  value={draft.status}
                  options={VISIBILITY}
                  onChange={(status) => change({ status })}
                />
              </CardContent>
            </Card>

            {(failure || errors.form) && (
              <FormAlert title="Not saved yet">{[failure, errors.form].filter(Boolean).join(' ')}</FormAlert>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving...' : isNew ? 'Add question' : 'Save changes'}
              </Button>
              <Button variant="outline" asChild>
                <Link to={back}>Cancel</Link>
              </Button>
              {stored && stored.status !== 'retired' && (
                <Button
                  type="button"
                  variant="ghost"
                  className="ms-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={busy}
                  onClick={() => setDeleting(true)}
                >
                  <Trash2 />
                  Delete
                </Button>
              )}
            </div>
          </div>

          <Card className="xl:sticky xl:top-24">
            <CardHeader>
              <CardTitle>What visitors see</CardTitle>
            </CardHeader>
            <CardContent>
              <QuestionPreview prompt={request.prompt} options={request.options.map((o) => o.content)} answer={request.answer} />
            </CardContent>
            {stored && (
              <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
                {stored.shown > 0
                  ? `Answered in ${stored.shown} finished ${stored.shown === 1 ? 'quiz' : 'quizzes'}, right ${Math.round((100 * stored.correct) / stored.shown)}% of the time.`
                  : 'Not answered in a finished quiz yet.'}{' '}
                Reference: <span className={code}>{stored.key}</span>
              </div>
            )}
          </Card>
        </form>
      </div>

      <DeleteItemDialog
        noun="question"
        text={stored?.prompt.text}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={remove}
        isDeleting={busy}
      />
    </>
  );
}
