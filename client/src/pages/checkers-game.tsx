import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// Piece types
const PIECES = {
  EMPTY: 0,
  PLAYER1: 1,        // Hello Kitty 🎀
  PLAYER1_KING: 3,   // Hello Kitty King 👑
  PLAYER2: 2,        // My Melody 🐰
  PLAYER2_KING: 4    // My Melody King 💎
} as const;

const PIECE_SYMBOLS = {
  [PIECES.PLAYER1]: '🎀',
  [PIECES.PLAYER1_KING]: '👑',
  [PIECES.PLAYER2]: '🐰',
  [PIECES.PLAYER2_KING]: '💎'
} as const;

type PieceType = typeof PIECES[keyof typeof PIECES];
type Board = PieceType[][];
type GameMode = 'pvp' | 'pvc';

interface GameState {
  board: Board;
  currentPlayer: 1 | 2;
  gameMode: GameMode | null;
  selectedSquare: { row: number; col: number } | null;
  validMoves: Move[];
  isGameOver: boolean;
  player1Score: number;
  player2Score: number;
  winner: 1 | 2 | null;
}

interface Move {
  row: number;
  col: number;
  type: 'move' | 'jump';
  captureRow?: number;
  captureCol?: number;
  captures?: { row: number; col: number }[];
}

// Initialize empty board
const createEmptyBoard = (): Board => Array(8).fill(null).map(() => Array(8).fill(PIECES.EMPTY));

// Initialize game board with pieces
const initializeBoard = (): Board => {
  const board = createEmptyBoard();
  
  // Place Hello Kitty pieces (Player 1) on top 3 rows
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 8; col++) {
      if ((row + col) % 2 === 1) {
        board[row][col] = PIECES.PLAYER1;
      }
    }
  }
  
  // Place My Melody pieces (Player 2) on bottom 3 rows  
  for (let row = 5; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if ((row + col) % 2 === 1) {
        board[row][col] = PIECES.PLAYER2;
      }
    }
  }
  
  return board;
};

export default function CheckersGame() {
  const [gameState, setGameState] = useState<GameState>({
    board: initializeBoard(),
    currentPlayer: 1,
    gameMode: null,
    selectedSquare: null,
    validMoves: [],
    isGameOver: false,
    player1Score: 12,
    player2Score: 12,
    winner: null
  });

  // Helper functions
  const isValidPosition = (row: number, col: number): boolean => 
    row >= 0 && row < 8 && col >= 0 && col < 8;

  const isPlayerPiece = (piece: PieceType, player: 1 | 2): boolean => {
    if (player === 1) {
      return piece === PIECES.PLAYER1 || piece === PIECES.PLAYER1_KING;
    } else {
      return piece === PIECES.PLAYER2 || piece === PIECES.PLAYER2_KING;
    }
  };

  const isOpponentPiece = (piece: PieceType, currentPlayer: 1 | 2): boolean => {
    if (currentPlayer === 1) {
      return piece === PIECES.PLAYER2 || piece === PIECES.PLAYER2_KING;
    } else {
      return piece === PIECES.PLAYER1 || piece === PIECES.PLAYER1_KING;
    }
  };

  const getMovementDirections = (piece: PieceType): [number, number][] => {
    if (piece === PIECES.PLAYER1) {
      return [[1, -1], [1, 1]]; // Hello Kitty moves down
    } else if (piece === PIECES.PLAYER2) {
      return [[-1, -1], [-1, 1]]; // My Melody moves up
    } else {
      // Kings can move in all directions
      return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    }
  };

  const getValidMoves = useCallback((row: number, col: number, board: Board, player?: 1 | 2): Move[] => {
    const moves: Move[] = [];
    const piece = board[row][col];
    const currentPlayer = player || gameState.currentPlayer;
    const directions = getMovementDirections(piece);

    // Check for jumps first (mandatory in checkers)
    const jumpMoves: Move[] = [];
    directions.forEach(([dRow, dCol]) => {
      const jumpRow = row + (dRow * 2);
      const jumpCol = col + (dCol * 2);
      const middleRow = row + dRow;
      const middleCol = col + dCol;

      if (
        isValidPosition(jumpRow, jumpCol) &&
        board[jumpRow][jumpCol] === PIECES.EMPTY &&
        isOpponentPiece(board[middleRow][middleCol], currentPlayer)
      ) {
        // Check for multi-jumps
        const multiJumps = findMultiJumps(board, jumpRow, jumpCol, piece, [{row: middleRow, col: middleCol}], currentPlayer);
        if (multiJumps.length > 0) {
          jumpMoves.push(...multiJumps.map(jump => ({
            row: jump.row,
            col: jump.col,
            type: 'jump' as const,
            captures: jump.captures
          })));
        } else {
          jumpMoves.push({
            row: jumpRow,
            col: jumpCol,
            type: 'jump',
            captureRow: middleRow,
            captureCol: middleCol,
            captures: [{row: middleRow, col: middleCol}]
          });
        }
      }
    });

    // If jumps are available, they are mandatory
    if (jumpMoves.length > 0) {
      return jumpMoves;
    }

    // Otherwise, check regular moves
    directions.forEach(([dRow, dCol]) => {
      const newRow = row + dRow;
      const newCol = col + dCol;

      if (isValidPosition(newRow, newCol) && board[newRow][newCol] === PIECES.EMPTY) {
        moves.push({ row: newRow, col: newCol, type: 'move' });
      }
    });

    return moves;
  }, [gameState.currentPlayer]);

  const findMultiJumps = (
    board: Board, 
    row: number, 
    col: number, 
    piece: PieceType, 
    previousCaptures: {row: number, col: number}[],
    currentPlayer: 1 | 2
  ): {row: number, col: number, captures: {row: number, col: number}[]}[] => {
    const tempBoard = board.map(r => [...r]);
    
    // Temporarily place piece and remove captured pieces
    tempBoard[row][col] = piece;
    previousCaptures.forEach(cap => {
      tempBoard[cap.row][cap.col] = PIECES.EMPTY;
    });

    const directions = getMovementDirections(piece);
    const multiJumps: {row: number, col: number, captures: {row: number, col: number}[]}[] = [];

    directions.forEach(([dRow, dCol]) => {
      const jumpRow = row + (dRow * 2);
      const jumpCol = col + (dCol * 2);
      const middleRow = row + dRow;
      const middleCol = col + dCol;

      if (
        isValidPosition(jumpRow, jumpCol) &&
        tempBoard[jumpRow][jumpCol] === PIECES.EMPTY &&
        isOpponentPiece(tempBoard[middleRow][middleCol], currentPlayer)
      ) {
        const newCaptures = [...previousCaptures, {row: middleRow, col: middleCol}];
        const furtherJumps = findMultiJumps(tempBoard, jumpRow, jumpCol, piece, newCaptures, currentPlayer);
        
        if (furtherJumps.length > 0) {
          multiJumps.push(...furtherJumps);
        } else {
          multiJumps.push({
            row: jumpRow,
            col: jumpCol,
            captures: newCaptures
          });
        }
      }
    });

    return multiJumps;
  };

  const getAllValidMovesForPlayer = useCallback((player: 1 | 2, board: Board): Move[] => {
    const allMoves: Move[] = [];
    
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        if (isPlayerPiece(board[row][col], player)) {
          const pieceMoves = getValidMoves(row, col, board, player);
          allMoves.push(...pieceMoves.map(move => ({...move, fromRow: row, fromCol: col})));
        }
      }
    }
    
    return allMoves;
  }, [getValidMoves]);

  const checkGameEnd = useCallback((board: Board, currentPlayer: 1 | 2): { isGameOver: boolean; winner: 1 | 2 | null } => {
    const player1Pieces = board.flat().filter(piece => isPlayerPiece(piece, 1)).length;
    const player2Pieces = board.flat().filter(piece => isPlayerPiece(piece, 2)).length;
    
    // Check if either player has no pieces left
    if (player1Pieces === 0) {
      return { isGameOver: true, winner: 2 };
    }
    if (player2Pieces === 0) {
      return { isGameOver: true, winner: 1 };
    }
    
    // Check if current player has no valid moves
    const validMoves = getAllValidMovesForPlayer(currentPlayer, board);
    if (validMoves.length === 0) {
      return { isGameOver: true, winner: currentPlayer === 1 ? 2 : 1 };
    }
    
    return { isGameOver: false, winner: null };
  }, [getAllValidMovesForPlayer]);

  const makeMove = useCallback((fromRow: number, fromCol: number, toRow: number, toCol: number) => {
    console.log('makeMove called:', { fromRow, fromCol, toRow, toCol });
    setGameState(prevState => {
      console.log('makeMove state:', { currentPlayer: prevState.currentPlayer, validMoves: prevState.validMoves.length });
      const newBoard = prevState.board.map(row => [...row]);
      const piece = newBoard[fromRow][fromCol];
      
      // For AI moves, generate the move object if not found in validMoves
      let move = prevState.validMoves.find(m => m.row === toRow && m.col === toCol);
      if (!move) {
        // Generate move object for AI moves or validate the move is legal
        const validMovesForPiece = getValidMoves(fromRow, fromCol, newBoard, prevState.currentPlayer);
        move = validMovesForPiece.find(m => m.row === toRow && m.col === toCol);
        if (!move) {
          console.log('Invalid move attempted:', { fromRow, fromCol, toRow, toCol });
          return prevState;
        }
        console.log('Generated move for AI:', move);
      }
      
      // Move piece
      newBoard[toRow][toCol] = piece;
      newBoard[fromRow][fromCol] = PIECES.EMPTY;
      
      let newPlayer1Score = prevState.player1Score;
      let newPlayer2Score = prevState.player2Score;
      
      // Handle captures
      if (move.type === 'jump' && move.captures) {
        move.captures.forEach(capture => {
          const capturedPiece = newBoard[capture.row][capture.col];
          newBoard[capture.row][capture.col] = PIECES.EMPTY;
          
          if (isPlayerPiece(capturedPiece, 1)) {
            newPlayer1Score--;
          } else if (isPlayerPiece(capturedPiece, 2)) {
            newPlayer2Score--;
          }
        });
      }
      
      // Check for king promotion
      let finalPiece = piece;
      if ((prevState.currentPlayer === 1 && toRow === 7 && piece === PIECES.PLAYER1) ||
          (prevState.currentPlayer === 2 && toRow === 0 && piece === PIECES.PLAYER2)) {
        finalPiece = prevState.currentPlayer === 1 ? PIECES.PLAYER1_KING : PIECES.PLAYER2_KING;
        newBoard[toRow][toCol] = finalPiece;
      }
      
      const nextPlayer = prevState.currentPlayer === 1 ? 2 : 1;
      const gameEndResult = checkGameEnd(newBoard, nextPlayer);
      
      return {
        ...prevState,
        board: newBoard,
        currentPlayer: nextPlayer,
        selectedSquare: null,
        validMoves: [],
        player1Score: newPlayer1Score,
        player2Score: newPlayer2Score,
        isGameOver: gameEndResult.isGameOver,
        winner: gameEndResult.winner
      };
    });
  }, [checkGameEnd]);

  const makeComputerMove = useCallback(() => {
    console.log('makeComputerMove called');
    const allMoves = getAllValidMovesForPlayer(2, gameState.board);
    console.log('AI found moves:', allMoves.length, allMoves);
    if (allMoves.length === 0) {
      console.log('AI has no valid moves');
      return;
    }
    
    // Prefer captures over regular moves
    const jumpMoves = allMoves.filter((move: any) => move.type === 'jump');
    const movesToConsider = jumpMoves.length > 0 ? jumpMoves : allMoves;
    console.log('AI considering moves:', movesToConsider.length, movesToConsider);
    
    // Simple AI: pick random valid move
    const randomMove = movesToConsider[Math.floor(Math.random() * movesToConsider.length)] as any;
    console.log('AI selected move:', randomMove);
    
    setTimeout(() => {
      console.log('AI executing move after timeout');
      makeMove(randomMove.fromRow, randomMove.fromCol, randomMove.row, randomMove.col);
    }, 1000);
  }, [gameState.board, getAllValidMovesForPlayer, makeMove]);

  // Computer move effect
  useEffect(() => {
    console.log('AI effect triggered:', {
      gameMode: gameState.gameMode,
      currentPlayer: gameState.currentPlayer,
      isGameOver: gameState.isGameOver
    });
    if (gameState.gameMode === 'pvc' && 
        gameState.currentPlayer === 2 && 
        !gameState.isGameOver) {
      console.log('AI conditions met, calling makeComputerMove');
      makeComputerMove();
    } else {
      console.log('AI conditions not met');
    }
  }, [gameState.currentPlayer, gameState.gameMode, gameState.isGameOver, makeComputerMove]);

  const handleSquareClick = (row: number, col: number) => {
    if (gameState.isGameOver) return;
    if (gameState.gameMode === 'pvc' && gameState.currentPlayer === 2) return;
    
    const piece = gameState.board[row][col];
    
    // If clicking on own piece, select it
    if (isPlayerPiece(piece, gameState.currentPlayer)) {
      const validMoves = getValidMoves(row, col, gameState.board, gameState.currentPlayer);
      setGameState(prev => ({
        ...prev,
        selectedSquare: { row, col },
        validMoves
      }));
    }
    // If clicking on valid move square
    else if (gameState.selectedSquare && 
             gameState.validMoves.some(move => move.row === row && move.col === col)) {
      makeMove(gameState.selectedSquare.row, gameState.selectedSquare.col, row, col);
    }
    // Deselect if clicking elsewhere
    else {
      setGameState(prev => ({
        ...prev,
        selectedSquare: null,
        validMoves: []
      }));
    }
  };

  const startGame = (mode: GameMode) => {
    setGameState({
      board: initializeBoard(),
      currentPlayer: 1,
      gameMode: mode,
      selectedSquare: null,
      validMoves: [],
      isGameOver: false,
      player1Score: 12,
      player2Score: 12,
      winner: null
    });
  };

  const restartGame = () => {
    if (gameState.gameMode) {
      startGame(gameState.gameMode);
    }
  };

  const backToMenu = () => {
    setGameState(prev => ({
      ...prev,
      gameMode: null,
      selectedSquare: null,
      validMoves: [],
      isGameOver: false,
      winner: null
    }));
  };

  const getSquareClass = (row: number, col: number) => {
    let classes = 'board-square ';
    classes += (row + col) % 2 === 0 ? 'light ' : 'dark ';
    
    if (gameState.selectedSquare?.row === row && gameState.selectedSquare?.col === col) {
      classes += 'selected ';
    }
    
    if (gameState.validMoves.some(move => move.row === row && move.col === col)) {
      classes += 'valid-move ';
    }
    
    return classes;
  };

  if (!gameState.gameMode) {
    return (
      <div className="min-h-screen p-4">
        <div className="container mx-auto max-w-6xl">
          {/* Game Header */}
          <div className="text-center mb-6">
            <h1 className="text-4xl md:text-6xl font-bold text-primary mb-2">
              🎀 Damas Hello Kitty 🎀
            </h1>
            <p className="text-lg text-muted-foreground">
              Jogo de Damas com suas personagens favoritas!
            </p>
          </div>

          {/* Game Mode Selection */}
          <Card className="game-card max-w-md mx-auto">
            <CardContent className="pt-6">
              <h2 className="text-2xl font-bold text-center mb-4 text-primary">
                Escolha o Modo de Jogo
              </h2>
              <div className="flex flex-col gap-4">
                <Button 
                  className="cute-button w-full text-lg py-6"
                  onClick={() => startGame('pvp')}
                  data-testid="button-start-pvp"
                >
                  👭 Jogador vs Jogador
                </Button>
                <Button 
                  className="cute-button secondary w-full text-lg py-6"
                  onClick={() => startGame('pvc')}
                  data-testid="button-start-pvc"
                >
                  🤖 Jogador vs Computador
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const currentTurnText = gameState.currentPlayer === 1 
    ? 'Hello Kitty 🎀' 
    : (gameState.gameMode === 'pvc' ? 'Computador 🤖' : 'My Melody 🐰');
  
  const gameModeText = gameState.gameMode === 'pvp' ? 'Jogador vs Jogador' : 'Jogador vs Computador';

  return (
    <div className="min-h-screen p-4">
      <div className="container mx-auto max-w-6xl">
        {/* Game Header */}
        <div className="text-center mb-6">
          <h1 className="text-4xl md:text-6xl font-bold text-primary mb-2">
            🎀 Damas Hello Kitty 🎀
          </h1>
          <p className="text-lg text-muted-foreground">
            Jogo de Damas com suas personagens favoritas!
          </p>
        </div>

        {/* Game Area */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Game Info Panel */}
          <div className="lg:col-span-1 space-y-4">
            <Card className="game-card">
              <CardContent className="pt-6">
                <h3 className="text-xl font-bold mb-3 text-primary">📊 Status do Jogo</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Modo:</span>
                    <Badge variant="secondary" data-testid="text-game-mode">{gameModeText}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Turno Atual:</span>
                    <Badge className="bg-primary text-primary-foreground" data-testid="text-current-turn">
                      {currentTurnText}
                    </Badge>
                  </div>
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-medium">Hello Kitty 🎀:</span>
                      <Badge className="bg-primary text-primary-foreground" data-testid="text-player1-score">
                        {gameState.player1Score}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-medium">My Melody 🐰:</span>
                      <Badge className="bg-accent text-accent-foreground" data-testid="text-player2-score">
                        {gameState.player2Score}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Game Controls */}
            <Card className="game-card">
              <CardContent className="pt-6">
                <h3 className="text-xl font-bold mb-3 text-primary">🎮 Controles</h3>
                <div className="space-y-2">
                  <Button 
                    className="cute-button w-full" 
                    onClick={restartGame}
                    data-testid="button-restart-game"
                  >
                    🔄 Reiniciar Jogo
                  </Button>
                  <Button 
                    className="cute-button secondary w-full" 
                    onClick={backToMenu}
                    data-testid="button-back-menu"
                  >
                    🏠 Menu Principal
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Rules */}
            <Card className="game-card">
              <CardContent className="pt-6">
                <h3 className="text-xl font-bold mb-3 text-primary">📋 Como Jogar</h3>
                <div className="text-sm text-muted-foreground space-y-2">
                  <p>• Clique em uma peça para selecioná-la</p>
                  <p>• Clique em um quadrado válido para mover</p>
                  <p>• Capture as peças do oponente saltando sobre elas</p>
                  <p>• Chegue ao final do tabuleiro para virar dama!</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Game Board */}
          <div className="lg:col-span-2 flex justify-center">
            <Card className="game-card max-w-lg w-full">
              <CardContent className="pt-6">
                <div className="game-board" data-testid="game-board">
                  {gameState.board.map((row, rowIndex) =>
                    row.map((piece, colIndex) => (
                      <div
                        key={`${rowIndex}-${colIndex}`}
                        className={getSquareClass(rowIndex, colIndex)}
                        onClick={() => handleSquareClick(rowIndex, colIndex)}
                        data-testid={`square-${rowIndex}-${colIndex}`}
                      >
                        {piece !== PIECES.EMPTY && (
                          <span className="piece" data-testid={`piece-${rowIndex}-${colIndex}`}>
                            {PIECE_SYMBOLS[piece]}
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Winner Modal */}
        {gameState.isGameOver && gameState.winner && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" data-testid="winner-modal">
            <Card className="game-card max-w-md mx-4 text-center">
              <CardContent className="pt-6">
                <div className="text-6xl mb-4 winner-animation">🏆</div>
                <h2 className="text-3xl font-bold text-primary mb-4">Parabéns!</h2>
                <p className="text-xl mb-6" data-testid="winner-text">
                  {gameState.winner === 1 
                    ? 'Hello Kitty 🎀 venceu!' 
                    : (gameState.gameMode === 'pvc' ? 'Computador 🤖 venceu!' : 'My Melody 🐰 venceu!')
                  }
                </p>
                <div className="flex gap-3 justify-center">
                  <Button 
                    className="cute-button" 
                    onClick={restartGame}
                    data-testid="button-restart-from-modal"
                  >
                    🔄 Jogar Novamente
                  </Button>
                  <Button 
                    className="cute-button secondary" 
                    onClick={backToMenu}
                    data-testid="button-menu-from-modal"
                  >
                    🏠 Menu Principal
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
