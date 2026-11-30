import { createApi } from '@reduxjs/toolkit/query/react';
import { adminBaseQuery } from '@/lib/api';

// What the quizzes ask: right/wrong questions (by category) and statements
// (by set), plus the overview that says which quiz draws from which of them.
//
// One slice rather than three, because they share a cache: adding or deleting
// a question changes the counts on the overview, and a tag can only invalidate
// queries of its own slice.

const part = encodeURIComponent;

export const contentApi = createApi({
  reducerPath: 'contentApi',
  baseQuery: adminBaseQuery,
  tagTypes: ['Overview', 'Question', 'Statement'],
  endpoints: (builder) => ({
    // Quizzes, their pools, and how much is in each. Drives the menu, the
    // dashboard and the forms.
    getOverview: builder.query({
      query: () => '/overview',
      providesTags: ['Overview'],
    }),

    getQuestions: builder.query({
      query: (category) => `/questions?category=${part(category)}`,
      transformResponse: (response) => response.questions,
      providesTags: ['Question'],
    }),
    getQuestion: builder.query({
      query: (id) => `/questions/${part(id)}`,
      providesTags: ['Question'],
    }),
    createQuestion: builder.mutation({
      query: (body) => ({ url: '/questions', method: 'POST', body }),
      invalidatesTags: ['Question', 'Overview'],
    }),
    updateQuestion: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/questions/${part(id)}`, method: 'PUT', body }),
      invalidatesTags: ['Question', 'Overview'],
    }),
    // Show, hide, delete ('retired') or restore without touching the content.
    setQuestionStatus: builder.mutation({
      query: ({ id, status }) => ({ url: `/questions/${part(id)}/status`, method: 'PUT', body: { status } }),
      invalidatesTags: ['Question', 'Overview'],
    }),

    getStatements: builder.query({
      query: (set) => `/statements?set=${part(set)}`,
      transformResponse: (response) => response.statements,
      providesTags: ['Statement'],
    }),
    getStatement: builder.query({
      query: (key) => `/statements/${part(key)}`,
      providesTags: ['Statement'],
    }),
    createStatement: builder.mutation({
      query: (body) => ({ url: '/statements', method: 'POST', body }),
      invalidatesTags: ['Statement', 'Overview'],
    }),
    updateStatement: builder.mutation({
      query: ({ key, ...body }) => ({ url: `/statements/${part(key)}`, method: 'PUT', body }),
      invalidatesTags: ['Statement', 'Overview'],
    }),
    setStatementStatus: builder.mutation({
      query: ({ key, status }) => ({ url: `/statements/${part(key)}/status`, method: 'PUT', body: { status } }),
      invalidatesTags: ['Statement', 'Overview'],
    }),
  }),
});

export const {
  useGetOverviewQuery,
  useGetQuestionsQuery,
  useGetQuestionQuery,
  useCreateQuestionMutation,
  useUpdateQuestionMutation,
  useSetQuestionStatusMutation,
  useGetStatementsQuery,
  useGetStatementQuery,
  useCreateStatementMutation,
  useUpdateStatementMutation,
  useSetStatementStatusMutation,
} = contentApi;
