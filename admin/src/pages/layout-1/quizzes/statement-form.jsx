import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { errorIssues, errorMessage } from '@/lib/api';
import { placeStatementIssues, readStatement, statementDraft } from '@/lib/draft';
import {
  useCreateStatementMutation,
  useGetStatementQuery,
  useSetStatementStatusMutation,
  useUpdateStatementMutation,
} from '@/features/content/contentApi';
import { StatementPreview } from '@/components/figures/previews';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { Choice, Field, FormAlert, VISIBILITY } from './form-parts';

/**
 * The form for one statement: agree/disagree (a mindset trait or the
 * self-rating) or a "what would you do" situation (a style dimension).
 */
export default function StatementForm({ overview, pool, itemId, back }) {
  const navigate = useNavigate();
  const isNew = itemId === 'new';
  const set = overview.sets.find((s) => s.id === pool.id);
  const situation = set.kind === 'choice';
  // Self-rating: only the wording can change.
  const fixed = set.id === 'self';
  const noun = situation ? 'situation' : 'statement';

  // Asked afresh every time the form opens: what is edited must be what is stored now.
  const loaded = useGetStatementQuery(itemId, { skip: isNew, refetchOnMountOrArgChange: true });
  const [createStatement] = useCreateStatementMutation();
  const [updateStatement] = useUpdateStatementMutation();
  const [setStatementStatus] = useSetStatementStatusMutation();

  const [draft, setDraft] = useState(() => (isNew ? statementDraft(set) : null));
  const [stored, setStored] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const [fromServer, setFromServer] = useState({});
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // A statement opened under a quiz it does not belong to (a pasted address).
  const elsewhere = loaded.data && loaded.data.set !== set.id;

  useEffect(() => {
    if (!draft && loaded.data && !loaded.isFetching && !elsewhere) {
      setStored(loaded.data);
      setDraft(statementDraft(set, loaded.data));
    }
  }, [draft, loaded.data, loaded.isFetching, elsewhere, set]);

  const title = `${isNew ? 'New' : 'Edit'} ${noun}`;

  if (!draft) {
    const problem = elsewhere
      ? 'That statement belongs to another quiz.'
      : loaded.error && loaded.error.status !== 401
        ? errorMessage(loaded.error)
        : null;
    return (
      <div className="container">
        {problem ? (
          <FormAlert title={`This ${noun} could not be opened`}>
            {problem}{' '}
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

  const { request, errors: found } = readStatement(draft, set);
  const errors = attempted ? { ...fromServer, ...found } : fromServer;

  function change(patch, ...alsoClear) {
    setDraft((current) => ({ ...current, ...patch }));
    setFailure(null);
    setFromServer((current) => {
      const next = { ...current };
      for (const field of [...Object.keys(patch), ...alsoClear, 'form']) delete next[field];
      return next;
    });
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
      if (isNew) await createStatement(request).unwrap();
      else await updateStatement({ key: itemId, ...request }).unwrap();
      toast.success(isNew ? `The ${noun} was added` : `The ${noun} was saved`);
      navigate(back);
    } catch (error) {
      // A session that ran out sends the page to sign-in by itself.
      if (error?.status === 401) return;
      setFromServer(placeStatementIssues(errorIssues(error)));
      setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await setStatementStatus({ key: itemId, status: 'retired' }).unwrap();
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
            <ToolbarPageTitle>
              <span className="capitalize">{isNew ? 'New' : 'Edit'}</span> {noun}
            </ToolbarPageTitle>
            <ToolbarDescription>
              <Link to={back} className="hover:text-primary">
                {set.label}
              </Link>
              <span className="text-muted-foreground">/</span>
              {isNew ? 'New' : 'Edit'}
            </ToolbarDescription>
          </ToolbarHeading>
        </Toolbar>

        {stored?.status === 'retired' && (
          <div className="mb-5">
            <FormAlert variant="warning" title={`This ${noun} was deleted`}>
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
                <CardTitle>{situation ? 'Situation' : 'Statement'}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5">
                <Field
                  label={situation ? 'What happens' : 'Statement'}
                  hint={
                    situation
                      ? 'A short everyday situation. The answers below say what each kind of person would do.'
                      : 'Something a visitor can agree or disagree with, in the first person.'
                  }
                  error={errors.text}
                >
                  {(control) => (
                    <Textarea
                      {...control}
                      rows={2}
                      maxLength={200}
                      value={draft.text}
                      onChange={(e) => change({ text: e.target.value })}
                    />
                  )}
                </Field>

                {situation &&
                  set.options.map((option) => (
                    <Field key={option.id} label={`${option.label} answer`} error={errors[`option:${option.id}`]}>
                      {(control) => (
                        <Input
                          {...control}
                          maxLength={200}
                          value={draft.options[option.id]}
                          onChange={(e) =>
                            change({ options: { ...draft.options, [option.id]: e.target.value } }, `option:${option.id}`)
                          }
                        />
                      )}
                    </Field>
                  ))}

                {!situation && set.facets.length > 0 && (
                  <>
                    <Field
                      label="It is about"
                      hint="The result shows a level for each of these, so a quiz takes the same number from each."
                      error={errors.facet}
                    >
                      {(control) => (
                        <Select value={draft.facet} onValueChange={(facet) => change({ facet })}>
                          <SelectTrigger {...control}>
                            <SelectValue placeholder="Choose..." />
                          </SelectTrigger>
                          <SelectContent>
                            {set.facets.map((facet) => (
                              <SelectItem key={facet.id} value={facet.id}>
                                {facet.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </Field>
                    <div className="flex items-start gap-2.5">
                      <Checkbox
                        id="reverse"
                        className="mt-0.5"
                        checked={draft.reverse}
                        onCheckedChange={(checked) => change({ reverse: checked === true })}
                      />
                      <div className="grid gap-1">
                        <Label htmlFor="reverse" className="cursor-pointer">
                          Worded the other way round
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          Most statements describe the difficulty, so agreeing means more of it. Tick this for one
                          that describes the opposite (such as “I stay fairly calm during exams”), so that agreeing
                          counts as less.
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {fixed ? (
              <FormAlert variant="info" title="One of the statements this quiz opens with">
                Its wording can change; it cannot be hidden or deleted here.
              </FormAlert>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Visibility</CardTitle>
                </CardHeader>
                <CardContent>
                  <Choice
                    label="Visibility"
                    hint="Hidden keeps it out of every quiz until you are happy with it."
                    value={draft.status}
                    options={VISIBILITY}
                    onChange={(status) => change({ status })}
                  />
                </CardContent>
              </Card>
            )}

            {(failure || errors.form) && (
              <FormAlert title="Not saved yet">{[failure, errors.form].filter(Boolean).join(' ')}</FormAlert>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving...' : isNew ? `Add ${noun}` : 'Save changes'}
              </Button>
              <Button variant="outline" asChild>
                <Link to={back}>Cancel</Link>
              </Button>
              {stored && !fixed && stored.status !== 'retired' && (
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
              <StatementPreview
                text={request.text}
                likert={!situation}
                options={situation ? request.options.map((o) => o.text) : overview.likert}
              />
            </CardContent>
            {stored && (
              <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
                Reference:{' '}
                <span className="rounded bg-muted px-1 py-0.5 font-mono text-[0.6875rem] text-foreground">{stored.key}</span>
              </div>
            )}
          </Card>
        </form>
      </div>

      <DeleteItemDialog
        noun={noun}
        text={stored?.text}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={remove}
        isDeleting={busy}
      />
    </>
  );
}
