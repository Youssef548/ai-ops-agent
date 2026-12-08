import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';

// Convention gates (typescript-code-conventions Rules 2-4). Globs are
// relative to this single package. The file sets below are disjoint, because a
// later block that sets no-restricted-syntax replaces an earlier one.
const SOURCE = '**/src/**';
const SCRIPTS = '**/scripts/**';
const TEST_DIR = 'test/**/*.ts';
const TEST_FILES = ['**/*.{test,spec}.ts'];
const INTERFACE_FILES = [
  '**/src/**/interfaces/**/*.ts',
  '**/src/**/*.interface.ts',
  '**/scripts/**/interfaces/**/*.ts',
  '**/scripts/**/*.interface.ts',
  'test/**/interfaces/**/*.ts',
  'test/**/*.interface.ts',
];
const DECLARATION_FILES = ['**/*.d.ts'];
// zod is imported only in schema files; everything else works with the types
// they derive. Schemas are parsed at the HTTP edge (routes), not in services.
const SOURCE_FILES = ['**/src/**/*.ts', '**/scripts/**/*.ts'];
const SCHEMA_FILES = ['**/schemas/*.schema.ts'];

const ZOD_IMPORT_MESSAGE =
  'zod is imported only in a schemas/*.schema.ts file. Parse at the edge (routes.ts), pass typed values to the service; to reach ZodError use lib/schemas/zod-error.schema.ts.';
const SHARED_TYPES_MESSAGE =
  'Hand-written interfaces and types live in a *.interface.ts file (Rule 4). A type derived from a value, (typeof X)[keyof typeof X] or z.infer<typeof X>, may stay beside it.';
const NAMED_SHAPES_MESSAGE =
  'Name the shape: declare an interface in a *.interface.ts file (Rule 3), or a const-object enum for a closed set of values (Rule 2).';

// Rule 4: hand-written shapes outside *.interface.ts, exported or not.
const SHARED_TYPES = [
  { selector: 'TSInterfaceDeclaration', message: SHARED_TYPES_MESSAGE },
  {
    selector:
      'TSTypeAliasDeclaration[typeAnnotation.type=/^(TSUnionType|TSIntersectionType|TSTypeLiteral|TSFunctionType|TSLiteralType|TSTupleType|TSMappedType)$/]',
    message: SHARED_TYPES_MESSAGE,
  },
];

// Rules 2 and 3: literal-union option sets and inline object shapes.
const NAMED_SHAPES = [
  {
    selector:
      'TSUnionType:has(> TSLiteralType):not(TSTypeParameterInstantiation > TSUnionType)',
    message:
      'A closed set of values is a const-object enum with a derived type (Rule 2), not a union of literals.',
  },
  {
    selector:
      ':function > :matches(Identifier, ObjectPattern, AssignmentPattern, RestElement) > TSTypeAnnotation > TSTypeLiteral',
    message: NAMED_SHAPES_MESSAGE,
  },
  {
    selector:
      ':function > AssignmentPattern > :matches(Identifier, ObjectPattern) > TSTypeAnnotation > TSTypeLiteral',
    message: NAMED_SHAPES_MESSAGE,
  },
  {
    selector: ':function > TSTypeAnnotation > TSTypeLiteral',
    message: NAMED_SHAPES_MESSAGE,
  },
  {
    selector:
      'VariableDeclarator > :matches(Identifier, ObjectPattern, ArrayPattern) > TSTypeAnnotation > TSTypeLiteral',
    message: NAMED_SHAPES_MESSAGE,
  },
  {
    selector: 'CallExpression > TSTypeParameterInstantiation TSTypeLiteral',
    message: NAMED_SHAPES_MESSAGE,
  },
  {
    selector:
      'TSTypeAliasDeclaration TSTypeParameterInstantiation > TSTypeLiteral',
    message: NAMED_SHAPES_MESSAGE,
  },
];

// The one block that sets no-restricted-imports: a later block that sets it
// replaces this one, so never add a second.
const schemaBlocks = [
  {
    files: SOURCE_FILES,
    ignores: SCHEMA_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'zod', message: ZOD_IMPORT_MESSAGE }],
          patterns: [{ group: ['zod/*'], message: ZOD_IMPORT_MESSAGE }],
        },
      ],
    },
  },
];

const conventionBlocks = [
  {
    files: [`${SOURCE}/*.ts`, `${SCRIPTS}/*.ts`],
    ignores: [...TEST_FILES, ...INTERFACE_FILES, ...DECLARATION_FILES],
    rules: {
      'no-restricted-syntax': ['error', ...SHARED_TYPES, ...NAMED_SHAPES],
    },
  },
  {
    files: INTERFACE_FILES,
    rules: { 'no-restricted-syntax': ['error', ...NAMED_SHAPES] },
  },
  // Tests: placement only. The source block ignores test files, so this replaces nothing.
  {
    files: [TEST_DIR, ...TEST_FILES],
    ignores: [...INTERFACE_FILES, ...DECLARATION_FILES],
    rules: { 'no-restricted-syntax': ['error', ...SHARED_TYPES] },
  },
];

export default defineConfig([
  { ignores: ['dist', 'node_modules', '.dependency-cruiser.cjs'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  ...conventionBlocks,
  ...schemaBlocks,
]);
