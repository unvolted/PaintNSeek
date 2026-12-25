"""Contact sheet of review renders: python art-source/sheet.py out.png columns name..."""
import sys, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); out, cols, names = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
args = []; 
for n in names: args += ['-i', os.path.join(HERE, 'renders', n + '.jpg')]
rows = -(-len(names) // cols); lay = '|'.join(f'{(i % cols) * 720}_{(i // cols) * 255}' for i in range(len(names)))
subprocess.run(['ffmpeg', '-v', 'error', '-y', *args, '-filter_complex', ''.join(f'[{i}]scale=720:255[s{i}];' for i in range(len(names))) + ''.join(f'[s{i}]' for i in range(len(names))) + f'xstack=inputs={len(names)}:layout={lay}:fill=black', '-frames:v', '1', out], check=True)
