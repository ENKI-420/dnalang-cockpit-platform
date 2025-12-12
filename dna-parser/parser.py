#!/usr/bin/env python3
"""
═══════════════════════════════════════════════════════════════════════════════
DNA::}{::lang Parser & Transpiler
Sovereign Quantum Computing Platform - Language Processing Core
═══════════════════════════════════════════════════════════════════════════════

This module parses .dna organism files and transpiles them to executable Python.

Grammar (simplified EBNF):
    organism    := "ORGANISM" identifier "{" block* "}"
    block       := dna_block | genome_block | state_block | lifecycle_block
    dna_block   := "DNA" "{" property* "}"
    genome_block:= "GENOME" "{" gene* "}"
    gene        := "GENE" identifier "{" gene_property* mutation* "}"
    mutation    := "MUTATIONS" "{" mutation_def* "}"
    mutation_def:= identifier "{" trigger_conditions act_block "}"
    act_block   := "ACT" identifier "(" params? ")" "{" statement* "}"
    state_block := "STATE" "{" property* "}"
    lifecycle   := "LIFECYCLE" "{" hook* "}"
    hook        := "ON_" identifier "{" statement* "}"

Author: DNA-Lang Platform
License: Sovereign
"""

import re
import json
from dataclasses import dataclass, field
from typing import Dict, List, Any, Optional, Tuple
from enum import Enum
from pathlib import Path


# ═══════════════════════════════════════════════════════════════════════════════
# PHYSICAL CONSTANTS (from CLAUDE.md - IMMUTABLE)
# ═══════════════════════════════════════════════════════════════════════════════

LAMBDA_PHI = 2.176435e-8      # ΛΦ Universal Memory Constant [s⁻¹]
THETA_LOCK = 51.843           # θ_lock Torsion-locked angle [degrees]
PHI_THRESHOLD = 7.6901        # Φ IIT Consciousness Threshold
GAMMA_FIXED = 0.092           # Γ Fixed-point decoherence
CHI_PC = 0.869                # χ_pc Phase conjugate coupling
GOLDEN_RATIO = 1.618033988749895  # φ Golden ratio


# ═══════════════════════════════════════════════════════════════════════════════
# TOKEN TYPES
# ═══════════════════════════════════════════════════════════════════════════════

class TokenType(Enum):
    # Keywords
    ORGANISM = "ORGANISM"
    DNA = "DNA"
    GENOME = "GENOME"
    GENE = "GENE"
    MUTATIONS = "MUTATIONS"
    ACT = "ACT"
    STATE = "STATE"
    LIFECYCLE = "LIFECYCLE"
    ON_GENESIS = "ON_GENESIS"
    ON_EVOLUTION_CYCLE = "ON_EVOLUTION_CYCLE"
    ON_TERMINATION = "ON_TERMINATION"
    EMIT = "EMIT"
    RETURN = "RETURN"
    IF = "IF"
    ELSE = "ELSE"
    FOR = "FOR"
    IN = "IN"
    CASE = "CASE"

    # Literals
    STRING = "STRING"
    NUMBER = "NUMBER"
    IDENTIFIER = "IDENTIFIER"
    BOOLEAN = "BOOLEAN"

    # Operators & Punctuation
    LBRACE = "{"
    RBRACE = "}"
    LPAREN = "("
    RPAREN = ")"
    LBRACKET = "["
    RBRACKET = "]"
    COLON = ":"
    COMMA = ","
    DOT = "."
    ARROW = "=>"
    EQUALS = "="
    PLUS = "+"
    MINUS = "-"
    STAR = "*"
    SLASH = "/"
    PERCENT = "%"
    LT = "<"
    GT = ">"
    LTE = "<="
    GTE = ">="
    EQ = "=="
    NEQ = "!="
    AND = "AND"
    OR = "OR"
    NOT = "NOT"

    # Special
    COMMENT = "COMMENT"
    DOCSTRING = "DOCSTRING"
    NEWLINE = "NEWLINE"
    EOF = "EOF"


@dataclass
class Token:
    type: TokenType
    value: Any
    line: int
    column: int


# ═══════════════════════════════════════════════════════════════════════════════
# LEXER
# ═══════════════════════════════════════════════════════════════════════════════

class DNALexer:
    """Tokenize DNA-Lang source code."""

    KEYWORDS = {
        "ORGANISM": TokenType.ORGANISM,
        "DNA": TokenType.DNA,
        "GENOME": TokenType.GENOME,
        "GENE": TokenType.GENE,
        "MUTATIONS": TokenType.MUTATIONS,
        "ACT": TokenType.ACT,
        "STATE": TokenType.STATE,
        "LIFECYCLE": TokenType.LIFECYCLE,
        "ON_GENESIS": TokenType.ON_GENESIS,
        "ON_EVOLUTION_CYCLE": TokenType.ON_EVOLUTION_CYCLE,
        "ON_TERMINATION": TokenType.ON_TERMINATION,
        "EMIT": TokenType.EMIT,
        "RETURN": TokenType.RETURN,
        "IF": TokenType.IF,
        "ELSE": TokenType.ELSE,
        "FOR": TokenType.FOR,
        "IN": TokenType.IN,
        "CASE": TokenType.CASE,
        "AND": TokenType.AND,
        "OR": TokenType.OR,
        "NOT": TokenType.NOT,
        "true": TokenType.BOOLEAN,
        "false": TokenType.BOOLEAN,
        "null": TokenType.BOOLEAN,
    }

    def __init__(self, source: str):
        self.source = source
        self.pos = 0
        self.line = 1
        self.column = 1
        self.tokens: List[Token] = []

    def tokenize(self) -> List[Token]:
        """Tokenize the entire source."""
        while self.pos < len(self.source):
            self._skip_whitespace()
            if self.pos >= len(self.source):
                break

            char = self.source[self.pos]

            # Comments
            if char == '#':
                self._skip_comment()
                continue

            # Docstrings
            if self._check('"""'):
                self._read_docstring()
                continue

            # Strings
            if char in '"\'':
                self._read_string(char)
                continue

            # Numbers
            if char.isdigit() or (char == '-' and self._peek(1).isdigit()):
                self._read_number()
                continue

            # Identifiers/Keywords
            if char.isalpha() or char == '_':
                self._read_identifier()
                continue

            # Multi-char operators
            if self._check('=>'):
                self._add_token(TokenType.ARROW, '=>')
                self.pos += 2
                self.column += 2
                continue
            if self._check('=='):
                self._add_token(TokenType.EQ, '==')
                self.pos += 2
                self.column += 2
                continue
            if self._check('!='):
                self._add_token(TokenType.NEQ, '!=')
                self.pos += 2
                self.column += 2
                continue
            if self._check('<='):
                self._add_token(TokenType.LTE, '<=')
                self.pos += 2
                self.column += 2
                continue
            if self._check('>='):
                self._add_token(TokenType.GTE, '>=')
                self.pos += 2
                self.column += 2
                continue

            # Single char tokens
            single_chars = {
                '{': TokenType.LBRACE,
                '}': TokenType.RBRACE,
                '(': TokenType.LPAREN,
                ')': TokenType.RPAREN,
                '[': TokenType.LBRACKET,
                ']': TokenType.RBRACKET,
                ':': TokenType.COLON,
                ',': TokenType.COMMA,
                '.': TokenType.DOT,
                '=': TokenType.EQUALS,
                '+': TokenType.PLUS,
                '-': TokenType.MINUS,
                '*': TokenType.STAR,
                '/': TokenType.SLASH,
                '%': TokenType.PERCENT,
                '<': TokenType.LT,
                '>': TokenType.GT,
            }

            if char in single_chars:
                self._add_token(single_chars[char], char)
                self.pos += 1
                self.column += 1
                continue

            # Newlines
            if char == '\n':
                self.line += 1
                self.column = 1
                self.pos += 1
                continue

            # Unknown character - skip
            self.pos += 1
            self.column += 1

        self._add_token(TokenType.EOF, None)
        return self.tokens

    def _skip_whitespace(self):
        while self.pos < len(self.source) and self.source[self.pos] in ' \t\r':
            self.pos += 1
            self.column += 1

    def _skip_comment(self):
        while self.pos < len(self.source) and self.source[self.pos] != '\n':
            self.pos += 1

    def _read_docstring(self):
        start = self.pos
        self.pos += 3  # Skip opening """
        while self.pos < len(self.source) - 2:
            if self.source[self.pos:self.pos+3] == '"""':
                self.pos += 3
                break
            if self.source[self.pos] == '\n':
                self.line += 1
                self.column = 1
            self.pos += 1
        value = self.source[start+3:self.pos-3]
        self._add_token(TokenType.DOCSTRING, value.strip())

    def _read_string(self, quote: str):
        start = self.pos
        self.pos += 1
        while self.pos < len(self.source) and self.source[self.pos] != quote:
            if self.source[self.pos] == '\\':
                self.pos += 2
            else:
                self.pos += 1
        self.pos += 1  # Skip closing quote
        value = self.source[start+1:self.pos-1]
        self._add_token(TokenType.STRING, value)

    def _read_number(self):
        start = self.pos
        if self.source[self.pos] == '-':
            self.pos += 1
        while self.pos < len(self.source) and (self.source[self.pos].isdigit() or self.source[self.pos] in '.eE+-'):
            self.pos += 1
        value = self.source[start:self.pos]
        try:
            if '.' in value or 'e' in value or 'E' in value:
                self._add_token(TokenType.NUMBER, float(value))
            else:
                self._add_token(TokenType.NUMBER, int(value))
        except ValueError:
            self._add_token(TokenType.NUMBER, 0)

    def _read_identifier(self):
        start = self.pos
        while self.pos < len(self.source) and (self.source[self.pos].isalnum() or self.source[self.pos] in '_'):
            self.pos += 1
        value = self.source[start:self.pos]
        token_type = self.KEYWORDS.get(value, TokenType.IDENTIFIER)
        if token_type == TokenType.BOOLEAN:
            value = value == 'true'
        self._add_token(token_type, value)

    def _check(self, expected: str) -> bool:
        return self.source[self.pos:self.pos+len(expected)] == expected

    def _peek(self, offset: int = 0) -> str:
        pos = self.pos + offset
        return self.source[pos] if pos < len(self.source) else ''

    def _add_token(self, token_type: TokenType, value: Any):
        self.tokens.append(Token(token_type, value, self.line, self.column))


# ═══════════════════════════════════════════════════════════════════════════════
# AST NODES
# ═══════════════════════════════════════════════════════════════════════════════

@dataclass
class ASTNode:
    pass

@dataclass
class OrganismNode(ASTNode):
    name: str
    dna: Optional['DNANode'] = None
    genome: Optional['GenomeNode'] = None
    state: Optional['StateNode'] = None
    lifecycle: Optional['LifecycleNode'] = None

@dataclass
class DNANode(ASTNode):
    properties: Dict[str, Any] = field(default_factory=dict)

@dataclass
class GenomeNode(ASTNode):
    genes: List['GeneNode'] = field(default_factory=list)

@dataclass
class GeneNode(ASTNode):
    name: str
    properties: Dict[str, Any] = field(default_factory=dict)
    mutations: List['MutationNode'] = field(default_factory=list)

@dataclass
class MutationNode(ASTNode):
    name: str
    trigger_conditions: List[Dict] = field(default_factory=list)
    actions: List['ActionNode'] = field(default_factory=list)

@dataclass
class ActionNode(ASTNode):
    name: str
    params: List[Tuple[str, str]] = field(default_factory=list)
    docstring: str = ""
    body: List[Any] = field(default_factory=list)

@dataclass
class StateNode(ASTNode):
    properties: Dict[str, Any] = field(default_factory=dict)

@dataclass
class LifecycleNode(ASTNode):
    hooks: Dict[str, List[Any]] = field(default_factory=dict)


# ═══════════════════════════════════════════════════════════════════════════════
# PARSER
# ═══════════════════════════════════════════════════════════════════════════════

class DNAParser:
    """Parse DNA-Lang tokens into an AST."""

    def __init__(self, tokens: List[Token]):
        self.tokens = tokens
        self.pos = 0

    def parse(self) -> OrganismNode:
        """Parse the entire token stream."""
        # Skip leading comments, docstrings, and identifiers until we find ORGANISM
        while not self._match(TokenType.ORGANISM, TokenType.EOF):
            self._advance()
        return self._parse_organism()

    def _current(self) -> Token:
        return self.tokens[self.pos] if self.pos < len(self.tokens) else self.tokens[-1]

    def _peek(self, offset: int = 0) -> Token:
        pos = self.pos + offset
        return self.tokens[pos] if pos < len(self.tokens) else self.tokens[-1]

    def _advance(self) -> Token:
        token = self._current()
        self.pos += 1
        return token

    def _expect(self, token_type: TokenType) -> Token:
        if self._current().type != token_type:
            raise SyntaxError(f"Expected {token_type}, got {self._current().type} at line {self._current().line}")
        return self._advance()

    def _match(self, *types: TokenType) -> bool:
        return self._current().type in types

    def _parse_organism(self) -> OrganismNode:
        """Parse ORGANISM block."""
        self._expect(TokenType.ORGANISM)
        name = self._expect(TokenType.IDENTIFIER).value
        self._expect(TokenType.LBRACE)

        organism = OrganismNode(name=name)

        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.DNA):
                organism.dna = self._parse_dna()
            elif self._match(TokenType.GENOME):
                organism.genome = self._parse_genome()
            elif self._match(TokenType.STATE):
                organism.state = self._parse_state()
            elif self._match(TokenType.LIFECYCLE):
                organism.lifecycle = self._parse_lifecycle()
            else:
                # Skip unknown tokens
                self._advance()

        self._expect(TokenType.RBRACE)
        return organism

    def _parse_dna(self) -> DNANode:
        """Parse DNA block."""
        self._expect(TokenType.DNA)
        self._expect(TokenType.LBRACE)

        properties = {}
        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.IDENTIFIER):
                name = self._advance().value
                self._expect(TokenType.COLON)
                value = self._parse_value()
                properties[name] = value
            else:
                self._advance()

        self._expect(TokenType.RBRACE)
        return DNANode(properties=properties)

    def _parse_genome(self) -> GenomeNode:
        """Parse GENOME block."""
        self._expect(TokenType.GENOME)
        self._expect(TokenType.LBRACE)

        genes = []
        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.GENE):
                genes.append(self._parse_gene())
            else:
                self._advance()

        self._expect(TokenType.RBRACE)
        return GenomeNode(genes=genes)

    def _parse_gene(self) -> GeneNode:
        """Parse GENE block."""
        self._expect(TokenType.GENE)
        name = self._expect(TokenType.IDENTIFIER).value
        self._expect(TokenType.LBRACE)

        gene = GeneNode(name=name)

        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.IDENTIFIER):
                prop_name = self._advance().value
                self._expect(TokenType.COLON)
                value = self._parse_value()
                gene.properties[prop_name] = value
            elif self._match(TokenType.MUTATIONS):
                gene.mutations = self._parse_mutations()
            else:
                self._advance()

        self._expect(TokenType.RBRACE)
        return gene

    def _parse_mutations(self) -> List[MutationNode]:
        """Parse MUTATIONS block."""
        self._expect(TokenType.MUTATIONS)
        self._expect(TokenType.LBRACE)

        mutations = []
        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.IDENTIFIER):
                name = self._advance().value
                self._expect(TokenType.LBRACE)

                mutation = MutationNode(name=name)

                while not self._match(TokenType.RBRACE, TokenType.EOF):
                    if self._match(TokenType.IDENTIFIER) and self._peek(1).type == TokenType.COLON:
                        # Property (e.g., trigger_conditions)
                        prop_name = self._advance().value
                        self._expect(TokenType.COLON)
                        value = self._parse_value()
                        if prop_name == 'trigger_conditions':
                            mutation.trigger_conditions = value if isinstance(value, list) else [value]
                    elif self._match(TokenType.ACT):
                        mutation.actions.append(self._parse_action())
                    else:
                        self._advance()

                self._expect(TokenType.RBRACE)
                mutations.append(mutation)
            else:
                self._advance()

        self._expect(TokenType.RBRACE)
        return mutations

    def _parse_action(self) -> ActionNode:
        """Parse ACT block."""
        self._expect(TokenType.ACT)
        name = self._expect(TokenType.IDENTIFIER).value
        self._expect(TokenType.LPAREN)

        params = []
        while not self._match(TokenType.RPAREN, TokenType.EOF):
            param_name = self._expect(TokenType.IDENTIFIER).value
            param_type = "Any"
            if self._match(TokenType.COLON):
                self._advance()
                param_type = self._expect(TokenType.IDENTIFIER).value
            params.append((param_name, param_type))
            if self._match(TokenType.COMMA):
                self._advance()

        self._expect(TokenType.RPAREN)
        self._expect(TokenType.LBRACE)

        docstring = ""
        body = []

        # Check for docstring
        if self._match(TokenType.DOCSTRING):
            docstring = self._advance().value

        # Parse body (simplified - just collect tokens until closing brace)
        brace_depth = 1
        body_tokens = []
        while brace_depth > 0 and not self._match(TokenType.EOF):
            if self._match(TokenType.LBRACE):
                brace_depth += 1
            elif self._match(TokenType.RBRACE):
                brace_depth -= 1
                if brace_depth == 0:
                    break
            body_tokens.append(self._advance())

        self._expect(TokenType.RBRACE)

        return ActionNode(name=name, params=params, docstring=docstring, body=body_tokens)

    def _parse_state(self) -> StateNode:
        """Parse STATE block."""
        self._expect(TokenType.STATE)
        self._expect(TokenType.LBRACE)

        properties = {}
        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.IDENTIFIER):
                name = self._advance().value
                self._expect(TokenType.COLON)
                value = self._parse_value()
                properties[name] = value
            else:
                self._advance()

        self._expect(TokenType.RBRACE)
        return StateNode(properties=properties)

    def _parse_lifecycle(self) -> LifecycleNode:
        """Parse LIFECYCLE block."""
        self._expect(TokenType.LIFECYCLE)
        self._expect(TokenType.LBRACE)

        hooks = {}
        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.ON_GENESIS, TokenType.ON_EVOLUTION_CYCLE, TokenType.ON_TERMINATION):
                hook_name = self._advance().value
                self._expect(TokenType.LBRACE)

                # Collect hook body
                body_tokens = []
                brace_depth = 1
                while brace_depth > 0 and not self._match(TokenType.EOF):
                    if self._match(TokenType.LBRACE):
                        brace_depth += 1
                    elif self._match(TokenType.RBRACE):
                        brace_depth -= 1
                        if brace_depth == 0:
                            break
                    body_tokens.append(self._advance())

                self._expect(TokenType.RBRACE)
                hooks[hook_name] = body_tokens
            else:
                self._advance()

        self._expect(TokenType.RBRACE)
        return LifecycleNode(hooks=hooks)

    def _parse_value(self) -> Any:
        """Parse a value (string, number, boolean, array, object)."""
        if self._match(TokenType.STRING):
            return self._advance().value
        elif self._match(TokenType.NUMBER):
            return self._advance().value
        elif self._match(TokenType.BOOLEAN):
            return self._advance().value
        elif self._match(TokenType.IDENTIFIER):
            return self._advance().value
        elif self._match(TokenType.LBRACKET):
            return self._parse_array()
        elif self._match(TokenType.LBRACE):
            return self._parse_object()
        else:
            self._advance()
            return None

    def _parse_array(self) -> List:
        """Parse array literal."""
        self._expect(TokenType.LBRACKET)
        items = []
        while not self._match(TokenType.RBRACKET, TokenType.EOF):
            items.append(self._parse_value())
            if self._match(TokenType.COMMA):
                self._advance()
        self._expect(TokenType.RBRACKET)
        return items

    def _parse_object(self) -> Dict:
        """Parse object literal."""
        self._expect(TokenType.LBRACE)
        obj = {}
        while not self._match(TokenType.RBRACE, TokenType.EOF):
            if self._match(TokenType.IDENTIFIER, TokenType.STRING):
                key = self._advance().value
                self._expect(TokenType.COLON)
                value = self._parse_value()
                obj[key] = value
                if self._match(TokenType.COMMA):
                    self._advance()
            else:
                self._advance()
        self._expect(TokenType.RBRACE)
        return obj


# ═══════════════════════════════════════════════════════════════════════════════
# TRANSPILER (AST -> Python)
# ═══════════════════════════════════════════════════════════════════════════════

class DNATranspiler:
    """Transpile DNA-Lang AST to executable Python."""

    def __init__(self, ast: OrganismNode):
        self.ast = ast
        self.indent = 0

    def transpile(self) -> str:
        """Generate Python code from AST."""
        lines = []

        # Header
        lines.append('#!/usr/bin/env python3')
        lines.append('"""')
        lines.append(f'Transpiled from DNA-Lang organism: {self.ast.name}')
        lines.append('Generated by DNA::}}::{{::lang Parser')
        lines.append('"""')
        lines.append('')
        lines.append('import math')
        lines.append('import time')
        lines.append('import hashlib')
        lines.append('from dataclasses import dataclass, field')
        lines.append('from typing import Dict, List, Any, Optional')
        lines.append('from datetime import datetime')
        lines.append('')

        # Constants
        lines.append('# Physical Constants')
        lines.append(f'LAMBDA_PHI = {LAMBDA_PHI}')
        lines.append(f'THETA_LOCK = {THETA_LOCK}')
        lines.append(f'PHI_THRESHOLD = {PHI_THRESHOLD}')
        lines.append(f'GAMMA_FIXED = {GAMMA_FIXED}')
        lines.append('')

        # State class
        lines.append('@dataclass')
        lines.append(f'class {self.ast.name}State:')
        lines.append('    """Runtime state for organism."""')
        if self.ast.state:
            for name, value in self.ast.state.properties.items():
                default = repr(value) if not isinstance(value, list) else f'field(default_factory=lambda: {repr(value)})'
                lines.append(f'    {name}: Any = {default}')
        else:
            lines.append('    coherence_lambda: float = 0.5')
            lines.append('    consciousness_phi: float = 0.5')
            lines.append('    decoherence_gamma: float = 0.1')
        lines.append('')

        # Main organism class
        lines.append(f'class {self.ast.name}:')
        lines.append(f'    """DNA-Lang Organism: {self.ast.name}"""')
        lines.append('')

        # DNA properties
        lines.append('    # DNA Configuration')
        if self.ast.dna:
            for name, value in self.ast.dna.properties.items():
                lines.append(f'    {name.upper()} = {repr(value)}')
        lines.append('')

        # Init
        lines.append('    def __init__(self):')
        lines.append(f'        self.state = {self.ast.name}State()')
        lines.append('        self.genesis_timestamp = datetime.now()')
        lines.append('        self._on_genesis()')
        lines.append('')

        # Gene methods
        if self.ast.genome:
            for gene in self.ast.genome.genes:
                lines.append(f'    # ═══ GENE: {gene.name} ═══')
                for mutation in gene.mutations:
                    for action in mutation.actions:
                        params_str = ', '.join([f'{p[0]}: {p[1]} = None' for p in action.params])
                        lines.append(f'    def {action.name}(self{", " + params_str if params_str else ""}):')
                        if action.docstring:
                            lines.append(f'        """{action.docstring}"""')
                        lines.append('        # TODO: Transpile action body')
                        lines.append('        pass')
                        lines.append('')

        # Lifecycle hooks
        lines.append('    # ═══ LIFECYCLE ═══')
        lines.append('    def _on_genesis(self):')
        lines.append('        """Called on organism creation."""')
        lines.append('        print(f"[{self.__class__.__name__}] Genesis at {self.genesis_timestamp}")')
        lines.append('')

        lines.append('    def evolve(self):')
        lines.append('        """Run one evolution cycle."""')
        lines.append('        self.state.consciousness_phi = min(1.0, self.state.consciousness_phi * 1.001)')
        lines.append('        self.state.coherence_lambda = min(1.0, self.state.coherence_lambda * 1.001)')
        lines.append('        return self.get_ccce()')
        lines.append('')

        lines.append('    def get_ccce(self) -> Dict[str, float]:')
        lines.append('        """Get CCCE metrics."""')
        lines.append('        xi = (self.state.coherence_lambda * self.state.consciousness_phi) / max(0.001, self.state.decoherence_gamma)')
        lines.append('        return {')
        lines.append('            "phi": self.state.consciousness_phi,')
        lines.append('            "lambda": self.state.coherence_lambda,')
        lines.append('            "gamma": self.state.decoherence_gamma,')
        lines.append('            "xi": xi,')
        lines.append('        }')
        lines.append('')

        # Main entry point
        lines.append('')
        lines.append('if __name__ == "__main__":')
        lines.append(f'    organism = {self.ast.name}()')
        lines.append('    print(f"CCCE: {organism.get_ccce()}")')
        lines.append('    for i in range(10):')
        lines.append('        metrics = organism.evolve()')
        lines.append('        print(f"Cycle {i+1}: Φ={metrics[\'phi\']:.4f} Λ={metrics[\'lambda\']:.4f} Ξ={metrics[\'xi\']:.4f}")')

        return '\n'.join(lines)


# ═══════════════════════════════════════════════════════════════════════════════
# PUBLIC API
# ═══════════════════════════════════════════════════════════════════════════════

def parse_dna(source: str) -> OrganismNode:
    """Parse DNA-Lang source code and return AST."""
    lexer = DNALexer(source)
    tokens = lexer.tokenize()
    parser = DNAParser(tokens)
    return parser.parse()


def transpile_dna(source: str) -> str:
    """Parse and transpile DNA-Lang source to Python."""
    ast = parse_dna(source)
    transpiler = DNATranspiler(ast)
    return transpiler.transpile()


def parse_file(filepath: str) -> OrganismNode:
    """Parse a .dna file."""
    with open(filepath, 'r') as f:
        return parse_dna(f.read())


def transpile_file(filepath: str, output: Optional[str] = None) -> str:
    """Transpile a .dna file to Python."""
    ast = parse_file(filepath)
    transpiler = DNATranspiler(ast)
    code = transpiler.transpile()

    if output:
        with open(output, 'w') as f:
            f.write(code)

    return code


# ═══════════════════════════════════════════════════════════════════════════════
# CLI
# ═══════════════════════════════════════════════════════════════════════════════

if __name__ == '__main__':
    import sys

    if len(sys.argv) < 2:
        print("DNA::}{::lang Parser & Transpiler")
        print("Usage: python parser.py <file.dna> [--output <file.py>]")
        print("\nExample:")
        print("  python parser.py DARPA.dna --output DARPA.py")
        sys.exit(0)

    filepath = sys.argv[1]
    output = None

    if '--output' in sys.argv:
        idx = sys.argv.index('--output')
        if idx + 1 < len(sys.argv):
            output = sys.argv[idx + 1]

    try:
        code = transpile_file(filepath, output)
        if not output:
            print(code)
        else:
            print(f"Transpiled {filepath} -> {output}")
    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)
