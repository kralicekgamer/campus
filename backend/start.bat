if not defined PORT set PORT=3001

python manage.py migrate
if errorlevel 1 exit /b 1
python manage.py seed_stops
if errorlevel 1 exit /b 1
python manage.py seed_lines
if errorlevel 1 exit /b 1
python manage.py runserver %PORT%