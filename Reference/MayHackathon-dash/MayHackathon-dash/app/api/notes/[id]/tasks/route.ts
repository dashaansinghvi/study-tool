import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/errors';

const TaskSchema = z.object({
  id: z.string(),
  text: z.string(),
  done: z.boolean(),
  due_date: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high']).nullable().optional(),
});

const UpdateTasksSchema = z.object({
  tasks: z.array(TaskSchema),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return apiError('unauthorized', 'Not signed in.');

  let body: unknown = {};
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : {};
  } catch {
    return apiError('bad_request', 'Body must be valid JSON.');
  }

  const parsed = UpdateTasksSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('bad_request', 'Invalid tasks array.', {
      details: parsed.error.flatten(),
    });
  }

  // Fetch the note first to check ownership
  const { data: note, error: noteError } = await supabase
    .from('notes')
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  if (noteError) {
    return apiError('internal', 'Failed to load note.', { details: noteError.message });
  }
  if (!note) return apiError('not_found', 'Note not found.');
  if (note.user_id !== user.id) {
    return apiError('forbidden', 'You do not own this note.');
  }

  // Update tasks
  const { data: updatedNote, error: updateError } = await supabase
    .from('notes')
    .update({ tasks: parsed.data.tasks })
    .eq('id', id)
    .select('id, tasks')
    .single();

  if (updateError) {
    return apiError('internal', 'Failed to update tasks.', { details: updateError.message });
  }

  return NextResponse.json({ note: updatedNote });
}
