with open(r'C:\Users\Jelly\.Bingo\bible.html', 'rb') as f:
    data = f.read()

before = data.count(b'\xe2\x80\x9c') + data.count(b'\xe2\x80\x9d')
print(f'Curly quotes before: {before}')

# Replace curly quotes used as HTML attribute delimiters only.
# Safe patterns that only appear in attribute positions (never in visible text):
#   =“ or =”   -> ="    (opening delimiter)
#   ”>              -> ">    (closing before end of tag)
#   ”<space>        -> " <space>  (closing before next attribute)
#   ”/              -> "/   (closing before self-close slash)
data = data.replace(b'=\xe2\x80\x9c', b'="')
data = data.replace(b'=\xe2\x80\x9d', b'="')
data = data.replace(b'\xe2\x80\x9d>', b'">')
data = data.replace(b'\xe2\x80\x9d ', b'" ')
data = data.replace(b'\xe2\x80\x9d/', b'"/')

after = data.count(b'\xe2\x80\x9c') + data.count(b'\xe2\x80\x9d')
print(f'Curly quotes after:  {after}')
print(f'Replaced: {before - after}')

with open(r'C:\Users\Jelly\.Bingo\bible.html', 'wb') as f:
    f.write(data)

print('Done.')
